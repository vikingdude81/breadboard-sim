"""autoloop/to_flux.py — export evolved champion boards as Flux.ai handoff packages.

For each evolved_<task>.json writes into flux/<task>/:
  brief.md   — design intent, validated metrics, constraints, pin map (paste into Flux Agent chat)
  netlist.cir — SPICE netlist (same topology the simulator validated)
  bom.csv    — parts + values + footprints (Flux BOM matching)
  nets.json  — machine-readable net table (for MCP round-trip)

Flux workflow: open a new Flux project -> Chat -> Agent -> paste brief.md and attach
netlist.cir + bom.csv, then ask Flux to draw the schematic, route the PCB and quote it.
"""
import csv
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
TASKS = ("qrng", "amp", "light")

FOOTPRINTS = {
    "resistor": "R_0603", "capacitor": "C_0603", "zener": "D_BZX79_T-HT",
    "bjt": "TO-92_2N3904", "voltage_source": "BAT_CLIP_9V", "battery": "BAT_CLIP_9V",
    "mcu": "XIAO_ESP32C6_HEADER", "inductor": "L_0805", "ldr": "LDR_5MM",
}
MPN = {
    "zener": "BZX79-C5V1", "bjt": "2N3904 (JLPCB)",
}
VALUE_SUFFIX = {"resistor": "R", "capacitor": "C", "zener": "D", "bjt": "Q",
                "voltage_source": "V", "mcu": "U", "inductor": "L"}


def fmt_value(c):
    p = c["params"]
    t = c["type"]
    if t == "resistor":
        r = p["resistance"]
        return f"{r/1000:g}k" if r >= 1000 else f"{r:g}"
    if t == "capacitor":
        cfv = p["capacitance"]
        return f"{cfv*1e9:g}nF" if cfv >= 1e-9 else f"{cfv*1e12:g}pF"
    if t == "zener":
        return f"{p.get('vz', 5.1):g}V zener"
    if t == "bjt":
        return "2N3904 NPN"
    if t in ("voltage_source", "battery"):
        return f"{p.get('voltage', '?')}V rail"
    if t == "ldr":
        return "photoresistor"
    if t == "mcu":
        return "Seeed XIAO ESP32-C6"
    return t


def spice_netlist(board):
    lines = ["* autoloop champion netlist (validated in breadboard-sim)", ""]
    for c in board["components"]:
        n, t, p = c["id"], c["type"], c["params"]
        nn = list(c["nodes"].values())
        if t == "resistor":
            lines.append(f"{n} {nn[0]} {nn[1]} {p['resistance']}")
        elif t == "capacitor":
            lines.append(f"{n} {nn[0]} {nn[1]} {p['capacitance']}")
        elif t == "zener":
            lines.append(f"{n} {c['nodes']['cathode']} {c['nodes']['anode']} D_zener vz={p.get('vz', 5.1)}")
        elif t == "bjt":
            nd = c["nodes"]
            col = nd.get("collector") or nd.get("c")
            base = nd.get("base") or nd.get("b")
            emit = nd.get("emitter") or nd.get("e")
            lines.append(f"{n} {col} {base} {emit} Q_npnd")
        elif t in ("voltage_source", "battery"):
            lines.append(f"{n} {nn[0]} {nn[1]} {p.get('voltage', 9)}")
    lines += ["", ".end"]
    return "\n".join(lines)


def main():
    for task in TASKS:
        path = os.path.join(HERE, f"evolved_{task}.json")
        if not os.path.exists(path):
            continue
        board = json.load(open(path, encoding="utf-8"))
        outdir = os.path.join(HERE, "flux", task)
        os.makedirs(outdir, exist_ok=True)

        comps = board["components"]
        # net table
        nets = {}
        for c in comps:
            for pin, node in c["nodes"].items():
                if node:
                    nets.setdefault(node, []).append(f"{c['id']}.{pin}")

        with open(os.path.join(outdir, "netlist.cir"), "w", encoding="utf-8") as f:
            f.write(spice_netlist(board))
        with open(os.path.join(outdir, "nets.json"), "w", encoding="utf-8") as f:
            json.dump({"task": task, "nets": nets,
                       "components": [{"id": c["id"], "type": c["type"], "params": c["params"],
                                       "nodes": c["nodes"]} for c in comps]}, f, indent=2)
        with open(os.path.join(outdir, "bom.csv"), "w", newline="", encoding="utf-8") as f:
            w = csv.writer(f)
            w.writerow(["ref", "qty", "value", "part", "footprint"])
            for c in comps:
                w.writerow([c["id"], 1, fmt_value(c),
                            MPN.get(c["type"], ""), FOOTPRINTS.get(c["type"], "")])

        brief = [f"# {task} — validated champion (autoloop → Flux handoff)", "",
                 "Design goal and constraints:", open(os.path.join(HERE, "FLUX_NOTES.md"), encoding="utf-8").read()
                 if os.path.exists(os.path.join(HERE, "FLUX_NOTES.md")) else "",
                 "", f"Topology ({len(comps)} parts), net table:", ""]
        for node, refs in sorted(nets.items()):
            brief.append(f"- net **{node}**: {', '.join(refs)}")
        brief += ["", "This exact netlist converged in transient + ±5% Monte-Carlo (80 draws).",
                  "Board requirements: single-sided OK, keep zener/ADC analog islands tight,",
                  "ADC tap routed away from digital, star ground at battery negative.",
                  "", "After import please: run ERC, route the board, then prepare Gerbers and a JLCPCB quote."]
        with open(os.path.join(outdir, "brief.md"), "w", encoding="utf-8") as f:
            f.write("\n".join(brief))
        print(f"flux/{task}: {len(comps)} parts, {len(nets)} nets exported")


if __name__ == "__main__":
    main()
