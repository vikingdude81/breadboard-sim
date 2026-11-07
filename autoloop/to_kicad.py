"""autoloop/to_kicad.py — generate real KiCad 10 projects from evolved champions.

Emits kicad/<task>/<task>.kicad_pro + .kicad_sch + .kicad_pcb (blank board) so the
design can be: opened in KiCad, updated-to-PCB, ERC'd, or imported into Flux.
Connectivity uses net-labels on pins (geometry-proof). Validated headlessly with
`kicad-cli sch erc` + `sch export netlist` compared against the simulator net table.
"""
import json
import os
import re
import shutil
import subprocess
import uuid
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
KICAD = r"C:\Program Files\KiCad\10.0\bin\kicad-cli.exe"
SYM_DIR = r"C:\Program Files\KiCad\10.0\share\kicad\symbols"
TASKS = ("qrng", "amp", "light")


# sim type -> (lib, symbol-name, {sim-node-key: kicad-pin-number-or-name-regex})
SYM_MAP = {
    "resistor": ("Device", "R", {"p": "1", "n": "2"}),
    "ldr": ("Device", "R", {"p": "1", "n": "2"}),
    "capacitor": ("Device", "C", {"p": "1", "n": "2"}),
    "battery": ("Device", "Battery", {"pos": "1", "neg": "2"}),
    "zener": ("Device", "D_Zener", {"anode": "1", "cathode": "2"}),
    "bjt": ("Device", "Q_NPN", {"base": "B", "collector": "C", "emitter": "E"}),
    "mcu": ("Connector", "Conn_01x03_Pin", {"A0": "1", "3V3": "2", "GND": "3"}),
}
FOOT = {
    "resistor": "Resistor_SMD:R_0603_1608Metric",
    "ldr": "OptoDevice:R_LDR_4.9x4.2mm_P2.54mm_Vertical",
    "capacitor": "Capacitor_SMD:C_0603_1608Metric",
    "battery": "Connector_PinHeader_2.54mm:PinHeader_1x02_P2.54mm_Vertical",
    "zener": "Diode_THT:D_DO-34_SOD68_P2.54mm_Vertical_CathodeUp",
    "bjt": "Package_TO_SOT_THT:TO-92_Inline_Wide",
    "mcu": "Connector_PinHeader_2.54mm:PinHeader_1x03_P2.54mm_Vertical",
}
VAL = {
    "resistor": lambda p: ("%g" % (p["resistance"] / 1000) + "k") if p["resistance"] >= 1000 else "%g" % p["resistance"],
    "ldr": lambda p: "LDR",
    "capacitor": lambda p: "%gn" % (p["capacitance"] * 1e9),
    "battery": lambda p: "%gV" % p.get("voltage", 9),
    "zener": lambda p: "BZX79-C%02d" % round(p.get("vz", 5.1) * 10),
    "bjt": lambda p: "2N3904",
    "mcu": lambda p: "XIAO ESP32-C6",
}

# ---------- s-expression ----------
TOK = re.compile(r'\(|\)|"(?:[^"\\]|\\.)*"|[^\s()"]+')

def parse(text):
    stack, cur = [], []
    for m in TOK.finditer(text):
        t = m.group(0)
        if t == "(":
            stack.append(cur); cur = []
        elif t == ")":
            done = cur; cur = stack.pop(); cur.append(done)
        elif t.startswith('"'):
            cur.append(("s", t[1:-1]))
        else:
            cur.append(t)
    return cur

def un(node):
    if isinstance(node, tuple):
        return '"' + node[1].replace("\\", "\\\\").replace('"', '\\"') + '"'
    if isinstance(node, (int, float)):
        return repr(node)
    if isinstance(node, list) and len(node) == 2 and node[0] == "s" and isinstance(node[1], (str, int, float)):
        return '"{}"'.format(node[1])
    if isinstance(node, list):
        return "(" + " ".join(un(c) for c in node) + ")"
    if re.fullmatch(r"[A-Za-z0-9_./+\-*:%!^~?#&=]+", node):
        return node
    return '"' + node + '"'

def find_symbol_block(lib_text, name):
    tree = parse(lib_text)
    if len(tree) == 1 and isinstance(tree[0], list):
        tree = tree[0]
    for item in tree:
        if isinstance(item, list) and len(item) > 1 and item[0] == "symbol" \
           and item[1][1] == name:
            return item
    raise KeyError(name)

def prefix_names(node, prefix):
    # KiCad 10: lib files use bare names; .kicad_sch lib_symbols wants the TOP-level
    # symbol prefixed ("Device:R") but nested unit symbols keep bare names ("R_1_1").
    if isinstance(node, list) and len(node) > 1 and node[0] == "symbol" \
       and isinstance(node[1], tuple):
        node[1] = ("s", prefix + ":" + node[1][1])
    return node

def symbol_pins(block):
    """return {pin_number: (x, y)} from the *_1_1 unit of an unprefixed lib block"""
    pins = {}
    def walk(n):
        if isinstance(n, list):
            if n and n[0] == "pin":
                num = name = None; at = (0, 0)
                for c in n[1:]:
                    if isinstance(c, list):
                        if c[0] == "number": num = c[1][1]
                        elif c[0] == "name" and len(c) > 1: name = c[1][1]
                        elif c[0] == "at": at = (float(c[1]), float(c[2]))
                if num is None and isinstance(n[1], tuple): num = n[1][1]
                pins[num or name or "1"] = at
            for c in n:
                walk(c)
    walk(block)
    return pins

def blank_pcb(nets):
    """minimal valid empty board; reuse layers boilerplate from demo"""
    demo = r"C:\Program Files\KiCad\10.0\share\kicad\demos\interf_u\interf_u.kicad_pcb"
    tree = parse(open(demo, encoding="utf-8").read())
    if len(tree) == 1 and isinstance(tree[0], list):
        tree = tree[0]
    head = [x for x in tree[1:] if isinstance(x, list) and x[0] in ("version", "generator", "generator_version", "general", "paper", "layers", "setup", "layer_pairs")]
    head.append(["net", "0", ["s", ""]])
    head.append(["embedded_fonts", "no"])
    return "(" + " ".join(un(x) for x in [tree[0]] + head) + ")"

def make_project(task, board):
    d = os.path.join(HERE, "kicad", task)
    os.makedirs(d, exist_ok=True)
    comps = board["components"]
    sch_uuid = str(uuid.uuid4())

    # gather needed lib symbol blocks
    lib_blocks, pin_maps = [], {}
    for c in comps:
        lib, sym, _ = SYM_MAP[c["type"]]
        key = (lib, sym)
        if key not in pin_maps:
            block = find_symbol_block(open(os.path.join(SYM_DIR, f"{lib}.kicad_sym"), encoding="utf-8").read(), sym)
            # strip trailing (embedded_fonts no) that is legal at lib-file level but not inside lib_symbols
            while block and isinstance(block[-1], list) and block[-1][0] == "embedded_fonts":
                block.pop()
            pin_maps[key] = symbol_pins(block)
            prefix_names(block, lib)
            lib_blocks.append(un(block))

    # place symbols on KiCad's 5.08mm grid (multiples of 1.27) so pin/label endpoints land on-grid
    net_pins = {}
    for c in comps:
        for net in c["nodes"].values():
            if net:
                net_pins[net] = net_pins.get(net, 0) + 1
    sym_sexprs, labels, nc_marks = [], [], []
    for i, c in enumerate(comps):
        lib, sym, pmap = SYM_MAP[c["type"]]
        x = 40.64 + (i % 6) * 25.4
        y = 35.56 + (i // 6) * 25.4
        u = str(uuid.uuid4())
        props = [
            ["property", ["s", "Reference"], ["s", c["id"]], ["at", x + 2.54, y - 5.08, 0], ["effects", ["font", ["size", "1.27", "1.27"]]]],
            ["property", ["s", "Value"], ["s", VAL[c["type"]](c["params"])], ["at", x + 2.54, y + 5.08, 0], ["effects", ["font", ["size", "1.27", "1.27"]]]],
            ["property", ["s", "Footprint"], ["s", FOOT[c["type"]]], ["at", x, y, 0], ["hide", "yes"], ["effects", ["font", ["size", "1.27", "1.27"]]]],
            ["property", ["s", "Datasheet"], ["s", ""], ["at", x, y, 0], ["hide", "yes"], ["effects", ["font", ["size", "1.27", "1.27"]]]],
        ]
        node = ["symbol", ["lib_id", ["s", f"{lib}:{sym}"]], ["at", x, y, 0], ["unit", "1"],
                ["exclude_from_sim", "no"], ["in_bom", "yes"], ["on_board", "yes"],
                ["dnp", "no"], ["uuid", ["s", u]]] + props
        node.append(["instances", ["project", ["s", task],
                     ["path", ["s", "/" + sch_uuid + "/" + u],
                      ["reference", ["s", c["id"]]], ["unit", "1"]]]])
        sym_sexprs.append(un(node))
        # net labels at pin endpoints; single-pin nets (e.g. MCU internal 3V3 rail) get no-connect marks
        for sim_key, net in c["nodes"].items():
            pin = pmap.get(sim_key)
            if pin is None or not net:
                continue
            px, py = pin_maps[(lib, sym)].get(pin, (0, 0))
            if net_pins[net] < 2:
                nc_marks.append(["no_connect", ["at", x + px, y + py], ["uuid", ["s", str(uuid.uuid4())]]])
                continue
            labels.append(["label", ["s", net], ["at", x + px, y + py, 0],
                           ["effects", ["font", ["size", "1.27", "1.27"]]], ["uuid", ["s", str(uuid.uuid4())]]])

    sch = "(kicad_sch (version 20250610) (generator \"eeschema\") (generator_version \"9.99\")\n"
    sch += f"  (uuid \"{sch_uuid}\")\n  (paper \"A4\")\n"
    sch += "  (title_block (title \"" + task + " autoloop champion\") (rev \"1.0\") (company \"xiao-c6-lab autoloop\"))\n"
    sch += "  (lib_symbols\n    " + "\n    ".join(lib_blocks) + "\n  )\n"
    sch += "\n  ".join(sym_sexprs) + "\n"
    for lab in labels:
        sch += "  " + un(lab) + "\n"
    for nc in nc_marks:
        sch += "  " + un(nc) + "\n"
    sch += "  (embedded_fonts no)\n)\n"
    with open(os.path.join(d, f"{task}.kicad_sch"), "w", encoding="utf-8") as f:
        f.write(sch)

    # minimal project file
    pro = {"metadata": {"format": 1, "version": "10000000009"}, "project": {"files": {}},
           "sheets": [{}], "boards": []}
    with open(os.path.join(d, f"{task}.kicad_pro"), "w", encoding="utf-8") as f:
        json.dump(pro, f, indent=2)

    with open(os.path.join(d, f"{task}.kicad_pcb"), "w", encoding="utf-8") as f:
        f.write(blank_pcb([]) + "\n")

    # zip for Flux import
    zpath = os.path.join(d, f"{task}_kicad.zip")
    with zipfile.ZipFile(zpath, "w", zipfile.ZIP_DEFLATED) as z:
        for ext in ("kicad_pro", "kicad_sch", "kicad_pcb"):
            z.write(os.path.join(d, f"{task}.{ext}"), f"{task}.{ext}")
    return d

def validate(task):
    d = os.path.join(HERE, "kicad", task)
    sch = os.path.join(d, f"{task}.kicad_sch")
    erc_json = os.path.join(d, "erc.json")
    subprocess.run([KICAD, "sch", "erc", sch, "--format", "json",
                    "--severity-error", "--severity-warning", "-o", erc_json], check=False)
    nl = os.path.join(d, "net.kicad_xml")
    r = subprocess.run([KICAD, "sch", "export", "netlist", "--format", "kicadxml", sch, "-o", nl],
                       capture_output=True, text=True)
    # parse exported nets (KiCad XML: <net name="/X"><node ref pin/>)
    xml = open(nl, encoding="utf-8").read()
    pairs = set()
    i0, i1 = xml.find("<nets"), xml.find("</nets>")
    if i0 >= 0:
        for m in re.finditer(r'<net code="\d+" name="([^"]+)"[^>]*>(.*?)</net>', xml[i0:i1], re.S):
            nm = m.group(1).lstrip("/")
            for mm in re.finditer(r'<node ref="([^"]+)" pin="([^"]+)"', m.group(2)):
                pairs.add((mm.group(1), nm))
    # expected pairs from sim board
    board = json.load(open(os.path.join(HERE, f"evolved_{task}.json"), encoding="utf-8"))
    expected = set()
    for c in board["components"]:
        for net in c["nodes"].values():
            if net:
                expected.add((c["id"], net))
    got = set(pairs)
    # KiCad represents single-pin nets as explicit "unconnected-(ref-Pin_x)" pseudo-nets;
    # reconcile those against the simulator's single-pin net entries (semantically identical).
    pin_count = {}
    for c in board["components"]:
        for net in c["nodes"].values():
            if net:
                pin_count[net] = pin_count.get(net, 0) + 1
    for ref, net in list(expected - got):
        if pin_count.get(net, 0) == 1 and any(g[0] == ref and g[1].startswith("unconnected-(") for g in got):
            expected.discard((ref, net))
            got.discard(next(g for g in got if g[0] == ref and g[1].startswith("unconnected-(")))
    missing = sorted(expected - got); extra = sorted(got - expected)
    try:
        erc = json.load(open(erc_json, encoding="utf-8"))
        # KiCad 10 JSON nests violations under each sheet, not at top level
        flat = [v for sh in erc.get("sheets", []) for v in sh.get("violations", [])] + erc.get("violations", [])
        n_err = sum(1 for v in flat if v.get("severity") == "error")
        n_warn = sum(1 for v in flat if v.get("severity") == "warning")
        if not erc.get("sheets") and not erc.get("violations"):
            n_err += 1  # failed/empty ERC report counts as a hard failure
    except Exception as e:
        n_err, n_warn = -1, -1
        erc = str(e)
    return {"missing": missing, "extra": extra, "erc_errors": n_err, "erc_warnings": n_warn}

if __name__ == "__main__":
    for task in TASKS:
        board = json.load(open(os.path.join(HERE, f"evolved_{task}.json"), encoding="utf-8"))
        d = make_project(task, board)
        rep = validate(task)
        print(task, "->", d)
        print("  nets match:", not rep["missing"] and not rep["extra"],
              "| missing:", rep["missing"][:6], "extra:", rep["extra"][:6],
              "| ERC errors:", rep["erc_errors"], "warnings:", rep["erc_warnings"])