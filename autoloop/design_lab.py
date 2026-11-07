#!/usr/bin/env python3
"""Multi-task autonomous board design lab for breadboard-sim.

tasks:
  qrng   — maximize avalanche-noise amplitude at the ADC tap (raw front end)
  amp    — tune a pre-wired CE gain stage conditioning the zener noise
  light  — LDR+BJT light switch hardened for a 3.3V MCU input (two-scenario DC)

Loop: board -> LLM (Strata :8080) JSON ops -> apply -> simulate -> score -> keep if better.
Usage: python design_lab.py --task amp --iters 6
Outputs: evolved_<task>.json (simulator-UI loadable), run_log_<task>.md
"""
import argparse, copy, json, re, statistics, sys, urllib.request

BASE = "http://localhost:8000"
LLM = "http://localhost:8080/v1/chat/completions"
MODEL = ""  # set via --model for multi-GPU islands
DENSITY, DT, TSTOP = 1e-5, 1e-6, 12e-3

FORBIDDEN_PARAMS = {"noise_density", "seed", "noise_model"}

# ---------------- base boards ----------------
MCU = {"id":"XIAO1","type":"mcu","label":"XIAO","params":{"model":"MCU_XIAO_ESP32C3","vcc":3.3,"adc_bits":12},
       "pin1":{"col":"e","row":8},"pin2":{"col":"f","row":8}}

def R(i,r,p,n,row,col="b"):
    return {"id":i,"type":"resistor","label":f"{r}","params":{"resistance":r},
            "pin1":{"col":col,"row":row},"pin2":{"col":col,"row":row+2},"nodes":{"p":p,"n":n}}

QRNG_BASE = {"format":"breadboard-sim","version":1,"wires":[],"components":[
 {"id":"BAT1","type":"battery","label":"9V Battery","params":{"voltage":9},
  "pin1":{"col":"a","row":2},"pin2":{"col":"a","row":4},"nodes":{"pos":"LE2","neg":"GND"}},
 R("R1",10000,"LE2","LE5",2),
 {"id":"Z1","type":"zener","label":"Zener 5.1V","params":{"vf":0.7,"vz":5.1},
  "pin1":{"col":"a","row":5},"pin2":{"col":"a","row":7},"nodes":{"cathode":"LE5","anode":"GND"}},
 R("R2",100000,"LE5","LE8",5,"c"),
 R("R3",10000,"LE8","GND",8,"a"),
 dict(MCU, nodes={"A0":"LE8","GND":"GND","3V3":"VCC3V3"})]}

AMP_BASE = {"format":"breadboard-sim","version":1,"wires":[],"components":[
 {"id":"BAT1","type":"battery","label":"9V Battery","params":{"voltage":9},
  "pin1":{"col":"a","row":2},"pin2":{"col":"a","row":4},"nodes":{"pos":"LE2","neg":"GND"}},
 R("R1",4700,"LE2","LE5",2),
 {"id":"Z1","type":"zener","label":"Zener 5.1V","params":{"vf":0.7,"vz":5.1},
  "pin1":{"col":"a","row":5},"pin2":{"col":"a","row":7},"nodes":{"cathode":"LE5","anode":"GND"}},
 {"id":"C1","type":"capacitor","label":"100n couple","params":{"capacitance":1e-7},
  "pin1":{"col":"c","row":5},"pin2":{"col":"c","row":7},"nodes":{"p":"LE5","n":"BASE"}},
 R("R4",33000,"LE5","BASE",5,"d"),
 R("R5",15000,"BASE","GND",8,"d"),
 {"id":"Q1","type":"bjt","label":"2N3904","params":{"bjt_type":"NPN","hfe":100,"vbe":0.7},
  "pin1":{"col":"e","row":12},"pin2":{"col":"f","row":12},"nodes":{"collector":"COL","base":"BASE","emitter":"EMIT"}},
 R("R6",680,"EMIT","GND",11,"c"),
 R("R7",2200,"LE2","COL",11,"f"),
 {"id":"C2","type":"capacitor","label":"10n couple","params":{"capacitance":1e-8},
  "pin1":{"col":"g","row":8},"pin2":{"col":"g","row":10},"nodes":{"p":"COL","n":"LE8"}},
 R("R8",47000,"LE2","LE8",11,"h"),
 R("R9",10000,"LE8","GND",14,"h"),
 dict(MCU, nodes={"A0":"LE8","GND":"GND","3V3":"VCC3V3"})]}

LIGHT_BASE = {"format":"breadboard-sim","version":1,"wires":[],"components":[
 {"id":"BAT1","type":"battery","label":"9V Battery","params":{"voltage":9},
  "pin1":{"col":"a","row":2},"pin2":{"col":"a","row":4},"nodes":{"pos":"LE2","neg":"GND"}},
 {"id":"BAT2","type":"battery","label":"2.9V pullup rail","params":{"voltage":2.9},
  "pin1":{"col":"a","row":12},"pin2":{"col":"a","row":14},"nodes":{"pos":"RAIL3","neg":"GND"}},
 R("R1",100000,"LE2","FB",2),
 R("LDR1",100000,"FB","GND",5,"c"),
 R("R2",1000,"FB","BASE",8,"c"),
 {"id":"Q1","type":"bjt","label":"2N3904","params":{"bjt_type":"NPN","hfe":100,"vbe":0.7},
  "pin1":{"col":"e","row":12},"pin2":{"col":"f","row":12},"nodes":{"collector":"OUT","base":"BASE","emitter":"GND"}},
 R("R3",4700,"RAIL3","OUT",11,"f"),
 dict(MCU, nodes={"A0":"OUT","GND":"GND","3V3":"VCC3V3"})]}

# ---------------- goal prompts ----------------
OPS_SCHEMA = """You edit a virtual breadboard. Reply with ONLY a JSON object:
{"rationale": "<one sentence>", "ops": [
 {"op":"set_param","id":"R1","param":"resistance","value":4700},
 {"op":"add","component":{"id":"C1","type":"capacitor","params":{"capacitance":1e-6},"nodes":{"p":"LE5","n":"GND"}}},
 {"op":"remove","id":"R2"}]}
Component types and pin names: battery(pos,neg){voltage}, resistor(p,n){resistance},
capacitor(p,n){capacitance}, zener(cathode,anode){vf,vz}, led(anode,cathode){vf},
bjt(collector,base,emitter){bjt_type,hfe,vbe}, mosfet(source,gate,drain){mtype,vth,K},
diode(anode,cathode){vf}, potentiometer(a,w,b){R,pos}.
Rules: never remove protected components; ids unique; at most 4 ops per reply;
never edit noise_density/seed/noise_model. Propose SMALL, physically-sensible changes."""

GOAL = {
 "qrng": """CRITICAL: SCORE is the NOISE amplitude at the ADC tap — in a noise source
(quantum random number generator) noise IS the product. HIGHER score is BETTER.
Never add capacitors/filters to reduce it. To raise the score: raise the divider
ratio R3/(R2+R3) while keeping ADC DC under 2.95 V (tolerance guard band), lower
the divider resistances, or add a BJT common-emitter gain stage between the zener
node and LE8 (proper base bias network so the DC collector sits in range,
coupling caps in SERIES only). Protected: XIAO1, BAT1, Z1.""",
 "amp": """CRITICAL: SCORE is the AC NOISE amplitude at the ADC tap LE8 — this is a
QRNG conditioner, noise IS the product, HIGHER score is BETTER. The board already
has a C1-coupled NPN common-emitter stage (Z1 noise -> C1 -> Q1 -> C2 -> LE8).
Tune bias/gain to raise AC amplitude at LE8 while keeping LE8 DC in 0.30-2.95 V:
- raise gain: larger R7 (collector) or smaller R6 (emitter), or add an emitter
  BYPASS capacitor from EMIT to GND (<=10nF) to kill degeneration at AC
- keep Q1 in the ACTIVE region: collector DC above emitter DC + 0.3 V, base-emitter ~0.6-0.8 V, collector DC not slammed to a rail
- coupling caps (C1,C2) stay in SERIES in the signal path; do not put big caps from LE8 to GND
- keep the zener in breakdown (LE5 near 5.1 V): if you load it harder, lower R1
R8/R9 re-bias LE8 around the coupled signal. Protected: XIAO1, BAT1, Z1, C1, C2, Q1 (params of Q1/R's/C's may be tuned; do not delete C1/C2/Q1).""",
 "light": """This is a light-activated switch (LDR1 = photocell; scenario values DARK=2 MOhm,
LIGHT=2 kohm) driving a 3.3V MCU input at node OUT.
SCORE = switching margin = min(Vout@light - 2.0, 0.8 - Vout@dark). HIGHER = BETTER.
HARD CONSTRAINT: OUT must stay <= 2.95 V in BOTH scenarios (MCU ceiling) and the
transistor must saturate in dark (collector ~0 V). The collector pull-up hangs off
the 2.9V BAT2 rail so the high state stays MCU-safe. Ways to improve margin:
raise hfe, lower R1 (more base drive -> deeper saturation), lower R2, tune R3.
Protected: XIAO1, BAT1, BAT2, LDR1, Q1 (do not delete; params tunable except LDR1).""",
}

PROTECTED = {
 "qrng":  {"XIAO1","BAT1","Z1"},
 "amp":   {"XIAO1","BAT1","Z1","C1","C2","Q1"},
 "light": {"XIAO1","BAT1","BAT2","LDR1","Q1"},
}

ADC_NODE = {"qrng":"LE8","amp":"LE8","light":"OUT"}  # qrng/amp also honor mcu A0
MAX_PARTS = {"qrng": 12, "amp": 14, "light": 12}

def post(path, payload):
    req = urllib.request.Request(BASE+path, json.dumps(payload).encode(), {"Content-Type":"application/json"})
    return json.loads(urllib.request.urlopen(req, timeout=120).read())

def to_backend(board, noise=True):
    comps = []
    for c in board["components"]:
        if c["type"] == "mcu":
            continue
        p = dict(c["params"])
        if noise and c["type"] == "zener":
            p["noise_density"] = DENSITY
            p["seed"] = 12345
        comps.append({"id": c["id"], "type": c["type"], "params": p, "nodes": c["nodes"]})
    return comps

def settled_sigma(wave):
    # honest metric: the ADC pin physically clamps to ~0.0-3.3 V (ESD diodes);
    # score what the digitizer actually sees, not a clipping-inflated phantom
    wave = [min(max(v, 0.0), 3.3) for v in wave]
    tail = wave[int(len(wave) * 0.4):]
    xs = list(range(len(tail)))
    xm, ym = statistics.mean(xs), statistics.mean(tail)
    denom = sum((x - xm) ** 2 for x in xs) or 1.0
    slope = sum((x - xm) * (y - ym) for x, y in zip(xs, tail)) / denom
    det = [y - (ym + slope * (x - xm)) for x, y in zip(xs, tail)]
    return statistics.pstdev(det), ym

def battery_power(board, bc):
    return sum(c["params"].get("voltage", 0) * abs(bc.get(c["id"], 0))
               for c in board["components"] if c["type"] == "battery")

def evaluate(task, board):
    node = ADC_NODE[task]
    comps = to_backend(board, noise=(task != "light"))
    try:
        if task == "light":
            dcs = {}
            for name, val in (("dark", 2e6), ("light", 2000.0)):
                sc = [dict(c, params=dict(c["params"], resistance=val)) if c["id"] == "LDR1" else c for c in comps]
                dcs[name] = post("/simulate", {"components": sc})
        else:
            dc = post("/simulate", {"components": comps})
            tr = post("/simulate/transient", {"components": comps, "t_stop": TSTOP, "dt": DT, "probe_nodes": [node]})
    except Exception as e:
        return None, f"solver error: {e}"

    if task == "light":
        vl = dcs["light"].get("node_voltages", {}).get(node)
        vd = dcs["dark"].get("node_voltages", {}).get(node)
        if vl is None or vd is None:
            return None, f"OUT node '{node}' not solved"
        pwr = battery_power(board, dcs["light"].get("branch_currents", {}))
        score = min(vl - 2.0, 0.8 - vd)
        info = f"margin={score:.2f}V Vlight={vl:.2f}V Vdark={vd:.2f}V P={pwr*1000:.1f}mW"
        viol = []
        if vl > 2.95: viol.append(f"OUT {vl:.2f}V at light exceeds 2.95V MCU ceiling")
        if vl < 1.0: viol.append(f"OUT {vl:.2f}V too low at light (switch not off?)")
        if pwr > 0.030: viol.append(f"power {pwr*1000:.0f}mW > 30mW")
        if len([c for c in board["components"] if c["type"] != "mcu"]) > 12: viol.append("more than 12 parts")
        if viol: return None, info + f" VIOLATIONS: {'; '.join(viol)}"
        return score, info + " OK"

    nv = dc.get("node_voltages", {})
    wave = tr.get("waveforms", {}).get(node) or []
    if len(wave) < 10:
        return None, f"no transient waveform on ADC node '{node}'"
    sigma, _ = settled_sigma(wave)
    sigma_uv = sigma * 1e6
    viol = []
    vadc = nv.get(node)
    if vadc is None:
        return None, f"ADC node '{node}' not solved"
    if not (0.30 <= vadc <= 2.95):
        viol.append(f"ADC DC {vadc:.2f}V outside robust 0.30-2.95V (tolerance guard band)")
    for c in board["components"]:
        if c["type"] == "zener":
            cath = nv.get(c["nodes"]["cathode"])
            if cath is None or cath < c["params"].get("vz", 5.1) - 0.2:
                viol.append(f"{c['id']} not in breakdown ({cath}V)")
        if c["type"] == "capacitor":
            n1, n2 = c["nodes"].get("p"), c["nodes"].get("n")
            if node in (n1, n2) and "GND" in (n1, n2) and c["params"].get("capacitance", 0) > 1e-7:
                viol.append(f"{c['id']} cap from ADC node to GND >100nF (ADC cannot sample)")
        if c["type"] == "bjt":
            vc, ve = nv.get(c["nodes"]["collector"]), nv.get(c["nodes"]["emitter"])
            if vc is not None and ve is not None and vc < ve + 0.3:
                viol.append(f"{c['id']} saturated/active violation (Vc {vc:.2f} Ve {ve:.2f})")
            vb = nv.get(c["nodes"]["base"])
            if vb is not None and ve is not None and not (0.4 <= vb - ve <= 1.0):
                viol.append(f"{c['id']} Vbe {vb-ve:.2f}V outside 0.4-1.0V")
    pwr = battery_power(board, dc.get("branch_currents", {}))
    if pwr > 0.030:
        viol.append(f"power {pwr*1000:.0f}mW > 30mW")
    if len([c for c in board["components"] if c["type"] != "mcu"]) > MAX_PARTS[task]:
        viol.append(f"more than {MAX_PARTS[task]} parts")
    info = f"sigma={sigma_uv:.0f}uV ADC={vadc:.2f}V P={pwr*1000:.1f}mW"
    if viol: return None, info + f" VIOLATIONS: {'; '.join(viol)}"
    return sigma_uv, info + " OK"

def auto_place(comp, board):
    used = set()
    for c in board["components"]:
        for pk in ("pin1", "pin2"):
            if pk in c:
                used.add((c[pk]["col"], c[pk]["row"]))
    col, row = "h", 3
    while ("h", row) in used or ("h", row+1) in used:
        row += 1
        if row > 27: col, row = ("j", 3) if col == "h" else ("h", 3)
    comp["pin1"] = {"col": col, "row": row}
    comp["pin2"] = {"col": col, "row": row + 2}
    return comp

def apply_ops(board, ops, protected):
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
                    if c["id"] == "LDR1" and op.get("param") == "resistance":
                        errs.append("LDR1 resistance is scenario-driven, protected"); continue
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
            if op.get("id") in protected:
                errs.append(f"cannot remove protected {op.get('id')}"); continue
            b["components"] = [c for c in b["components"] if c["id"] != op.get("id")]
        else:
            errs.append(f"unknown op {op['op']}")
    return b, errs

def ask_llm(task, board, info, feedback, iter_no):
    parts = [{k: v for k, v in c.items() if k in ("id","type","params","nodes")} for c in board["components"]]  # noqa: E501
    user = (f"ITERATION {iter_no}\nCURRENT SCORE: {info}\nBOARD (components):\n{json.dumps(parts)}\n"
            + (f"LAST FEEDBACK: {feedback}\n" if feedback else "")
            + "\nPropose the next improvement.")
    system = OPS_SCHEMA + "\n\n" + GOAL[task]
    body = {"messages": [{"role":"system","content":system}, {"role":"user","content":user}],
            "temperature": 0.7, "max_tokens": 3500}
    if MODEL:
        body["model"] = MODEL
    req = urllib.request.Request(LLM, json.dumps(body).encode(), {"Content-Type":"application/json"})
    r = json.loads(urllib.request.urlopen(req, timeout=180).read())
    txt = (r.get("choices", [{}])[0].get("message", {}) or {}).get("content") or ""
    m = re.search(r"\{.*\}", txt, re.S)
    if not m:
        raise ValueError(f"no JSON in model reply: {txt[:200]!r}")
    obj = json.loads(m.group(0))
    return obj.get("ops", []), obj.get("rationale", "")

def run_task(task, iters, tag="", seed=None):
    base = {"qrng": QRNG_BASE, "amp": AMP_BASE, "light": LIGHT_BASE}[task]
    protected = PROTECTED[task]
    best = copy.deepcopy(base)
    sfx = ("_" + tag) if tag else ""
    if seed:
        try:
            sb = json.load(open(seed, encoding="utf-8"))
            ss, si = evaluate(task, sb)
            if ss is not None:
                best, score, info = sb, ss, si
                print(f"[{task}] island seed {seed}: {info}")
        except Exception as e:
            print(f"[{task}] seed load failed ({e}); starting from base")
    score, info = evaluate(task, best)
    if score is None:
        print(f"[{task}] baseline broken: {info}"); return False
    log = [f"# Design lab: {task}\nbaseline: {info}\n"]
    print(f"[{task}] baseline: {info}")
    feedback = ""
    for i in range(1, iters+1):
        try:
            ops, rationale = ask_llm(task, best, info, feedback, i)
        except Exception as e:
            log.append(f"## iter {i}: LLM error {e}")
            feedback = f"your last reply was invalid ({e}); reply with ONLY the JSON object"
            continue
        cand, errs = apply_ops(best, ops, protected)
        if errs:
            feedback = "op errors: " + "; ".join(errs)
            log.append(f"## iter {i}: ops rejected: {errs}")
            continue
        ns, ni = evaluate(task, cand)
        if ns is not None and ns > score:
            best, score, info = cand, ns, ni
            with open(f"evolved_{task}{sfx}.json", "w", encoding="utf-8") as f:
                json.dump(best, f, indent=1)
            feedback = ""
            print(f"[{task}] iter {i}: ACCEPT  ({rationale})  -> {info}")
            log.append(f"## iter {i}: ACCEPT — {rationale}\nops: {json.dumps(ops)}\n{info}")
        else:
            feedback = f"last change did not improve score (got {ni})"
            print(f"[{task}] iter {i}: reject  ({rationale})  -> {ni}")
            log.append(f"## iter {i}: reject — {rationale}\nops: {json.dumps(ops)}\n{ni}")
    with open(f"run_log_{task}{sfx}.md", "w", encoding="utf-8") as f:
        f.write("\n".join(log) + "\n")
    print(f"[{task}] BEST: {info}\nboard saved to evolved_{task}{sfx}.json")
    return True

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--task", required=True, choices=["qrng", "amp", "light"])
    ap.add_argument("--iters", type=int, default=6)
    ap.add_argument("--llm", default="", help="chat-completions URL (island GPU)")
    ap.add_argument("--model", default="", help="model id for that endpoint")
    ap.add_argument("--tag", default="", help="suffix for output files (island id)")
    ap.add_argument("--seed", default="", help="board JSON to start from (champion migration)")
    a = ap.parse_args()
    global LLM, MODEL
    if a.llm:
        LLM = a.llm
    MODEL = a.model
    sys.exit(0 if run_task(a.task, a.iters, tag=a.tag, seed=a.seed or None) else 1)

if __name__ == "__main__":
    main()
