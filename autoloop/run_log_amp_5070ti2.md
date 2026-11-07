# Design lab: amp
baseline: sigma=442863uV ADC=2.60V P=21.4mW OK

## iter 1: ops rejected: ['add needs id/type/nodes']
## iter 2: reject — Add a small emitter bypass capacitor to reduce AC degeneration and increase gain at LE8 while preserving Zener breakdown and DC bias.
ops: [{"op": "add", "component": {"id": "EBC", "type": "capacitor", "params": {"capacitance": 1e-08}, "nodes": {"p": "EMIT", "n": "GND"}, "pin1": {"col": "h", "row": 9}, "pin2": {"col": "h", "row": 11}}}]
sigma=562576uV ADC=2.60V P=21.4mW VIOLATIONS: more than 14 parts
## iter 3: reject — Increasing collector resistor and reducing emitter resistor boosts AC gain, raising noise amplitude while preserving DC bias and protection constraints.
ops: [{"op": "set_param", "id": "R6", "param": "resistance", "value": 100}, {"op": "set_param", "id": "R7", "param": "resistance", "value": 10000}]
sigma=27097uV ADC=2.60V P=15.7mW VIOLATIONS: Q1 saturated/active violation (Vc 0.12 Ve 0.10)
## iter 4: reject — Add a small emitter bypass capacitor to reduce AC voltage across Q1 and move it out of saturation, addressing the active region violation without affecting DC bias.
ops: [{"op": "add", "component": {"id": "C6", "type": "capacitor", "params": {"capacitance": 1e-08}, "nodes": {"p": "EMIT", "n": "GND"}, "pin1": {"col": "h", "row": 9}, "pin2": {"col": "h", "row": 11}}}]
sigma=562576uV ADC=2.60V P=21.4mW VIOLATIONS: more than 14 parts
