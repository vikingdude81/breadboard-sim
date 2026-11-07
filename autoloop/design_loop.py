#!/usr/bin/env python3
"""Autonomous board design loop for breadboard-sim.

Loop: current board -> LLM (Strata :8080) proposes JSON edit ops -> apply ->
simulate (DC + seeded avalanche-noise transient) -> score -> keep if better.
Hill-climbing with error feedback; every iteration is logged.

Usage: python design_loop.py [--iters 6] [--raw]
Outputs: evolved_best.json (loadable by the simulator UI), run_log.md
"""
import argparse, copy, json, math, re, statistics, sys, urllib.request

BASE = "http://localhost:8000"
LLM = "http://localhost:8080/v1/chat/completions"
DENSITY, DT, TSTOP = 1e-5, 1e-6, 12e-3   # V/sqrt(Hz) zener series noise, sim grid (12 ms = long settle)

FORBIDDEN_PARAMS = {"noise_density", "seed", "noise_model"}  # never let the model game the metric

RAW_LAYOUT = {  # == templates.js qrngLayout() (board format)
 "format": "breadboard-sim", "version": 1, "wires": [],
 "components": [
  {"id":"BAT1","type":"battery","label":"9V Battery","params":{"voltage":9},
   "pin1":{"col":"a","row":2},"pin2":{"col":"a","row":4},"nodes":{"pos":"LE2","neg":"GND"}},
  {"id":"R1","type":"resistor","label":"10k bias","params":{"resistance":10000},
   "pin1":{"col":"b","row":2},"pin2":{"col":"b","row":5},"nodes":{"p":"LE2","n":"LE5"}},
  {"id":"Z1","type":"zener","label":"Zener 5.1V","params":{"vf":0.7,"vz":5.1},
   "pin1":{"col":"a","row":5},"pin2":{"col":"a","row":7},"nodes":{"cathode":"LE5","anode":"GND"}},
  {"id":"R2","type":"resistor","label":"100k couple","params":{"resistance":100000},
   "pin1":{"col":"c","row":5},"pin2":{"col":"c","row":8},"nodes":{"p":"LE5","n":"LE8"}},
  {"id":"R3","type":"resistor","label":"10k pulldown","params":{"resistance":10000},
   "pin1":{"col":"a","row":8},"pin2":{"col":"a","row":10},"nodes":{"p":"LE8","n":"GND"}},
  {"id":"XIAO1","type":"mcu","label":"XIAO","params":{"model":"MCU_XIAO_ESP32C3","vcc":3.3,"adc_bits":12},
   "pin1":{"col":"e","row":8},"pin2":{"col":"f","row":8},"nodes":{"A0":"LE8","GND":"GND","3V3":"VCC3V3"}},
 ]}

SCHEMA = """You edit a virtual breadboard. Reply with ONLY a JSON object:
{"rationale": "<one sentence>", "ops": [
 {"op":"set_param","id":"R1","param":"resistance","value":4700},
 {"op":"add","component":{"id":"C1","type":"capacitor","params":{"capacitance":1e-6},"nodes":{"p":"LE5","n":"GND"}}},
 {"op":"remove","id":"R2"}]}
Component types and pin names: battery(pos,neg){voltage}, resistor(p,n){resistance},
capacitor(p,n){capacitance}, zener(cathode,anode){vf,vz}, led(anode,cathode){vf},
bjt(collector,base,emitter){bjt_type,hfe,vbe}, diode(anode,cathode){vf}.
Rules: never touch the XIAO1 mcu component or node names LE5/LE8/GND; the ADC pin is
XIAO1.A0; ids unique; at most 4 ops per reply; never edit noise_density/seed/noise_model
params. Propose SMALL, physically-sensible changes.
CRITICAL: SCORE is the NOISE amplitude at the ADC tap — in a noise source
(quantum random number generator) noise IS the product. HIGHER score is BETTER.
Never add capacitors/filters to reduce it (caps on the ADC node above 10nF are
rejected anyway). To raise the score: raise the divider ratio R3/(R2+R3) while
keeping ADC DC under 2.95 V (tolerance guard band), lower the divider resistances (keeps ratio, raises
signal and keeps ADC source impedance low), or add a BJT common-emitter gain
stage between the zener node and LE8 (base bias network, collector to the LE8
side). Capacitors only for AC coupling in series with the signal path, <=10nF."""

def post(path, payload):
    req = urllib.request.Request(BASE+path, json.dumps(payload).encode(), {"Content-Type": "application/json"})
    return json.loads(urllib.request.urlopen(req, timeout=120).read())

def adc_node(board):
    for c in board["components"]:
        if c["type"] == "mcu":
            return c["nodes"].get("A0")
    raise SystemExit("no mcu A0 pin on board")

def to_backend(board):
    comps = []
    for c in board["components"]:
        if c["type"] == "mcu":
            continue
        p = dict(c["params"])
        if c["type"] == "zener":
            p["noise_density"] = DENSITY
            p["seed"] = 12345
        comps.append({"id": c["id"], "type": c["type"], "params": p, "nodes": c["nodes"]})
    return comps

def evaluate(board):
    node = adc_node(board)
    comps = to_backend(board)
    try:
        dc = post("/simulate", {"components": comps})
        tr = post("/simulate/transient", {"components": comps, "t_stop": TSTOP, "dt": DT, "probe_nodes": [node]})
    except Exception as e:
        return None, f"solver error: {e}"
    nv = dc.get("node_voltages", {})
    bc = dc.get("branch_currents", {})
    wave = tr.get("waveforms", {}).get(node) or []
    if len(wave) < 10:
        return None, f"no transient waveform on ADC node '{node}'"
    # Score noise on the settled tail only, after removing residual linear
    # drift (RC settling) — otherwise a big coupling cap's charging ramp
    # masquerades as "noise" and the loop games the metric.
    tail = wave[int(len(wave) * 0.4):]
    xs = list(range(len(tail)))
    xm, ym = statistics.mean(xs), statistics.mean(tail)
    denom = sum((x - xm) ** 2 for x in xs) or 1.0
    slope = sum((x - xm) * (y - ym) for x, y in zip(xs, tail)) / denom
    det = [y - (ym + slope * (x - xm)) for x, y in zip(xs, tail)]
    sigma_uv = statistics.pstdev(det) * 1e6
    dc_adc = nv.get(node, ym)
    viol = []
    vadc = nv.get(node)
    if vadc is None:
        return None, f"ADC node '{node}' not solved"
    # Robustness margin: +/-5% resistor tolerance moves ADC DC by ~0.09V std;
    # iter-8 best sat at 3.20V and clipped >3.3V in worst MC draws. Enforce a
    # 3-sigma guard band so evolved boards survive part tolerances.
    if not (0.30 <= vadc <= 2.95):
        viol.append(f"ADC DC {vadc:.2f}V outside robust 0.30-2.95V (tolerance guard band)")
    for c in board["components"]:
        if c["type"] == "zener":
            cath = nv.get(c["nodes"]["cathode"])
            if cath is None or cath < c["params"].get("vz", 5.1) - 0.2:
                viol.append(f"{c['id']} not in breakdown ({cath}V)")
        if c["type"] == "capacitor":
            if node in (c["nodes"].get("p"), c["nodes"].get("n")) and c["params"].get("capacitance", 0) > 1e-8:
                viol.append(f"{c['id']} cap on ADC node >100nF (ADC cannot sample it)")
    pwr = sum(c["params"].get("voltage", 0) * abs(bc.get(c["id"], 0)) for c in board["components"] if c["type"] == "battery")
    if pwr > 0.025:
        viol.append(f"power {pwr*1000:.0f}mW > 25mW")
    if len([c for c in board["components"] if c["type"] != "mcu"]) > 12:
        viol.append("more than 12 parts")
    if viol:
        return sigma_uv - 2000*len(viol), f"sigma={sigma_uv:.0f}uV ADC={vadc:.2f}V P={pwr*1000:.1f}mW VIOLATIONS: {'; '.join(viol)}"
    return sigma_uv, f"sigma={sigma_uv:.0f}uV ADC={vadc:.2f}V P={pwr*1000:.1f}mW OK"

def auto_place(comp, board):
    used = set()
    for c in board["components"]:
        for pk in ("pin1", "pin2"):
            if pk in c:
                used.add((c[pk]["col"], c[pk]["row"]))
    col, row = "h", 3
    while ("h", row) in used or ("h", row+1) in used or (col, row) in used:
        row += 1
        if row > 27: col, row = ("j", 3) if col == "h" else ("h", 3)
    comp["pin1"] = {"col": col, "row": row}
    comp["pin2"] = {"col": col, "row": row + 2}
    return comp

def apply_ops(board, ops):
    b = copy.deepcopy(board)
    errs = []
    for op in ops:
        if not isinstance(op, dict) or "op" not in op:
            errs.append(f"bad op {op}"); continue
        if op["op"] == "set_param":
            hit = False
            for c in b["components"]:
                if c["id"] == op.get("id"):
                    hit = True
                    if op.get("param") in FORBIDDEN_PARAMS:
                        errs.append(f"param {op['param']} is forbidden"); continue
                    c["params"][op["param"]] = float(op["value"])
            if not hit: errs.append(f"no component {op.get('id')}")
        elif op["op"] == "add":
            comp = op.get("component", {})
            if not comp.get("id") or not comp.get("type") or not comp.get("nodes"):
                errs.append("add needs id/type/nodes"); continue
            if any(c["id"] == comp["id"] for c in b["components"]):
                errs.append(f"duplicate id {comp['id']}"); continue
            b["components"].append(auto_place(comp, b))
        elif op["op"] == "remove":
            if op.get("id") == "XIAO1":
                errs.append("cannot remove XIAO1"); continue
            b["components"] = [c for c in b["components"] if c["id"] != op.get("id")]
        else:
            errs.append(f"unknown op {op['op']}")
    return b, errs

def ask_llm(board, info, feedback, iter_no):
    parts = [p for c in board["components"] for p in [{k: v for k, v in c.items() if k in ("id","type","params","nodes")}]]
    user = (f"ITERATION {iter_no}\nCURRENT SCORE: {info}\nBOARD (components):\n{json.dumps(parts)}\n"
            + (f"LAST FEEDBACK: {feedback}\n" if feedback else "")
            + "\nPropose the next improvement.")
    body = {"messages": [{"role": "system", "content": SCHEMA}, {"role": "user", "content": user}],
            "temperature": 0.7, "max_tokens": 3500}
    req = urllib.request.Request(LLM, json.dumps(body).encode(), {"Content-Type": "application/json"})
    r = json.loads(urllib.request.urlopen(req, timeout=180).read())
    txt = (r.get("choices", [{}])[0].get("message", {}) or {}).get("content") or ""
    m = re.search(r"\{.*\}", txt, re.S)
    if not m:
        raise ValueError(f"no JSON in model reply: {txt[:200]!r}")
    obj = json.loads(m.group(0))
    return obj.get("ops", []), obj.get("rationale", "")

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--iters", type=int, default=6)
    args = ap.parse_args()

    best = copy.deepcopy(RAW_LAYOUT)
    score, info = evaluate(best)
    if score is None:
        print("baseline broken:", info); sys.exit(1)
    log = [f"# Autonomous design run\nbaseline: {info}\n"]
    print(f"baseline: {info}")
    feedback = ""
    for i in range(1, args.iters+1):
        try:
            ops, rationale = ask_llm(best, info, feedback, i)
        except Exception as e:
            log.append(f"## iter {i}: LLM error {e}")
            feedback = f"your last reply was invalid ({e}); reply with ONLY the JSON object"
            continue
        cand, errs = apply_ops(best, ops)
        if errs:
            feedback = "op errors: " + "; ".join(errs)
            log.append(f"## iter {i}: ops rejected: {errs}")
            continue
        ns, ni = evaluate(cand)
        if ns is not None and ns > score:
            best, score, info = cand, ns, ni
            with open("evolved_best.json", "w", encoding="utf-8") as f:
                json.dump(best, f, indent=1)
            feedback = ""
            print(f"iter {i}: ACCEPT  ({rationale})  -> {info}")
            log.append(f"## iter {i}: ACCEPT — {rationale}\nops: {json.dumps(ops)}\n{info}")
        else:
            feedback = f"last change did not improve score (got {ni})"
            print(f"iter {i}: reject  ({rationale})  -> {ni}")
            log.append(f"## iter {i}: reject — {rationale}\nops: {json.dumps(ops)}\n{ni}")
    with open("run_log.md", "w", encoding="utf-8") as f:
        f.write("\n".join(log) + "\n")
    print(f"\nBEST: {info}\nboard saved to evolved_best.json")

if __name__ == "__main__":
    main()
