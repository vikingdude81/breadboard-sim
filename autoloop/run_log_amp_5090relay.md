# Design lab: amp
baseline: sigma=406071uV ADC=2.58V P=21.9mW OK

## iter 1: ACCEPT — Raise the output-side coupling divider impedances to reduce AC loading at LE8 while preserving the same LE8 DC bias point.
ops: [{"op": "set_param", "id": "R8", "param": "resistance", "value": 150000}, {"op": "set_param", "id": "R9", "param": "resistance", "value": 61000}]
sigma=429005uV ADC=2.60V P=21.6mW OK
## iter 2: reject — Increase collector load slightly for more gain and lower the R9/R8 divider ratio to move LE8 DC toward the middle of the allowed window, giving more AC headroom.
ops: [{"op": "set_param", "id": "R7", "param": "resistance", "value": 4300}, {"op": "set_param", "id": "R9", "param": "resistance", "value": 39000}]
sigma=384416uV ADC=1.86V P=21.6mW OK
## iter 3: ACCEPT — Increase the collector load impedance seen through C2 by scaling R8 and R9 upward while preserving the LE8 DC bias ratio, which raises AC gain without pushing Q1 out of its active region.
ops: [{"op": "set_param", "id": "R8", "param": "resistance", "value": 300000}, {"op": "set_param", "id": "R9", "param": "resistance", "value": 122000}]
sigma=442863uV ADC=2.60V P=21.4mW OK
## iter 4: reject — Increase collector load and lower emitter degeneration to raise AC voltage gain while keeping the transistor safely active and LE8 DC bias unchanged through the coupling cap.
ops: [{"op": "set_param", "id": "R7", "param": "resistance", "value": 15000}, {"op": "set_param", "id": "R6", "param": "resistance", "value": 180}, {"op": "add", "component": {"id": "C5", "type": "capacitor", "params": {"capacitance": 1e-08}, "nodes": {"p": "EMIT", "n": "GND"}, "pin1": {"col": "h", "row": 9}, "pin2": {"col": "h", "row": 11}}}]
sigma=25049uV ADC=2.60V P=13.0mW VIOLATIONS: Q1 saturated/active violation (Vc 0.14 Ve 0.12); more than 14 parts
