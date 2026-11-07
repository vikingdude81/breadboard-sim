# Design lab: qrng
baseline: sigma=3995uV ADC=2.95V P=13.0mW OK

## iter 1: reject — Increasing the divider ratio R3/(R2+R3) and adding a common‑emitter gain stage will amplify the zener node voltage before it reaches the ADC, enhancing signal‑to‑noise ratio while keeping the ADC reference below 2.95 V.
ops: [{"op": "add", "component": {"id": "BJT1", "type": "bjt", "params": {"bjt_type": "hfe", "vbe": 2.5}, "nodes": {"collector": "LE5", "base": "BJT_N", "emitter": "LE8"}, "pin1": {"col": "h", "row": 3}, "pin2": {"col": "h", "row": 5}}}, {"op": "set_param", "id": "R3", "param": "resistance", "value": 3000}]
sigma=113339uV ADC=-0.44V P=32.3mW VIOLATIONS: ADC DC -0.44V outside robust 0.30-2.95V (tolerance guard band); Z1 not in breakdown (-0.699996V); BJT1 saturated/active violation (Vc -0.70 Ve -0.44); BJT1 Vbe 0.33V outside 0.4-1.0V; power 32mW > 30mW
## iter 2: LLM error no JSON in model reply: ''
## iter 3: LLM error Expecting ',' delimiter: line 7 column 28 (char 273)
## iter 4: reject — Increasing the divider ratio R3/(R2+R3) by lowering R2 and raising R3 moves more voltage to the Zener node, reducing the effective reference at the ADC and improving noise performance while keeping the ADC reading under the 2.95 V limit.
ops: [{"op": "set_param", "id": "R2", "param": "resistance", "value": 1500}, {"op": "set_param", "id": "R3", "param": "resistance", "value": 3000}]
sigma=4605uV ADC=3.40V P=13.0mW VIOLATIONS: ADC DC 3.40V outside robust 0.30-2.95V (tolerance guard band)
## iter 5: LLM error no JSON in model reply: ''
## iter 6: reject — Increasing the divider ratio raises the noise amplitude at the ADC tap, which improves the score, while keeping the ADC voltage under the 2.95 V limit and not removing any protected components.
ops: [{"op": "set_param", "id": "R2", "param": "resistance", "value": 1500}]
sigma=4297uV ADC=3.17V P=13.0mW VIOLATIONS: ADC DC 3.17V outside robust 0.30-2.95V (tolerance guard band)
