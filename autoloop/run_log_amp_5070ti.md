# Design lab: amp
baseline: sigma=257480uV ADC=2.58V P=21.9mW OK

## iter 1: ops rejected: ['add needs id/type/nodes']
## iter 2: ACCEPT — Adding a small emitter bypass capacitor (≤10 nF) from the NPN emitter to ground reduces the voltage drop across the emitter resistor, increasing the effective gain of the coupled stage and boosting the AC amplitude at LE8 while preserving the Zener’s breakdown voltage and DC operating range.
ops: [{"op": "add", "component": {"id": "C4", "type": "capacitor", "params": {"capacitance": 1e-08}, "nodes": {"p": "EMIT", "n": "GND"}, "pin1": {"col": "h", "row": 6}, "pin2": {"col": "h", "row": 8}}}]
sigma=406071uV ADC=2.58V P=21.9mW OK
## iter 3: LLM error no JSON in model reply: ''
## iter 4: ops rejected: ['add needs id/type/nodes']
