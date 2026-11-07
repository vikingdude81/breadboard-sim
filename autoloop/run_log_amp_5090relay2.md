# Design lab: amp
baseline: sigma=442863uV ADC=2.60V P=21.4mW OK

## iter 1: reject — Increase collector resistance and lower emitter resistance to raise AC gain while rebiasing the output divider to keep LE8 centered and safe.
ops: [{"op": "set_param", "id": "R7", "param": "resistance", "value": 5600}, {"op": "set_param", "id": "R6", "param": "resistance", "value": 390}, {"op": "set_param", "id": "R8", "param": "resistance", "value": 220000}, {"op": "set_param", "id": "R9", "param": "resistance", "value": 100000}]
sigma=166223uV ADC=2.81V P=21.1mW VIOLATIONS: Q1 saturated/active violation (Vc 0.66 Ve 0.59)
## iter 2: reject — Increase collector AC gain by raising R7 to 4.7k while keeping Q1 active.
ops: [{"op": "set_param", "id": "R7", "param": "resistance", "value": 4700}]
sigma=285229uV ADC=2.60V P=21.4mW OK
## iter 3: reject — Raise AC gain by increasing R7 and lowering R6, while re-biasing the base with R5 so Q1 stays active and LE8 DC remains near 2.6 V.
ops: [{"op": "set_param", "id": "R7", "param": "resistance", "value": 4700}, {"op": "set_param", "id": "R6", "param": "resistance", "value": 330}, {"op": "set_param", "id": "R5", "param": "resistance", "value": 8200}, {"op": "set_param", "id": "C3", "param": "capacitance", "value": 5e-09}]
sigma=418171uV ADC=2.60V P=14.9mW OK
## iter 4: ACCEPT — Increase AC gain by lowering emitter degeneration and raising collector load while keeping Q1 safely active and LE8 DC unchanged.
ops: [{"op": "set_param", "id": "R6", "param": "resistance", "value": 330.0}, {"op": "set_param", "id": "R7", "param": "resistance", "value": 3600.0}, {"op": "set_param", "id": "C3", "param": "capacitance", "value": 4.7e-07}, {"op": "set_param", "id": "C4", "param": "capacitance", "value": 4.7e-07}]
sigma=687626uV ADC=2.60V P=25.7mW OK
