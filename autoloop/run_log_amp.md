# Design lab: amp
baseline: sigma=17208uV ADC=1.58V P=19.0mW OK

## iter 1: ACCEPT — Add an emitter bypass capacitor and raise the output load/coupling network to increase AC gain and reduce attenuation at LE8 while keeping DC bias near 1.6 V.
ops: [{"op": "add", "component": {"id": "C3", "type": "capacitor", "params": {"capacitance": 1e-08}, "nodes": {"p": "EMIT", "n": "GND"}, "pin1": {"col": "h", "row": 3}, "pin2": {"col": "h", "row": 5}}}, {"op": "set_param", "id": "C2", "param": "capacitance", "value": 1e-07}, {"op": "set_param", "id": "R8", "param": "resistance", "value": 100000}, {"op": "set_param", "id": "R9", "param": "resistance", "value": 21000}]
sigma=173536uV ADC=1.56V P=18.3mW OK
## iter 2: ACCEPT — Increase collector resistor to raise AC voltage gain while lowering emitter resistor to reduce degeneration and improve transconductance, keeping the transistor active and LE8 DC near mid-rail.
ops: [{"op": "set_param", "id": "R7", "param": "resistance", "value": 3300}, {"op": "set_param", "id": "R6", "param": "resistance", "value": 470}, {"op": "set_param", "id": "R8", "param": "resistance", "value": 82000}, {"op": "set_param", "id": "R9", "param": "resistance", "value": 33000}]
sigma=257480uV ADC=2.58V P=21.9mW OK
## iter 3: reject — Increase stage gain by lowering the emitter resistor and modestly raising the collector resistor while keeping Q1 in the active region and LE8 DC near the existing divider value.
ops: [{"op": "set_param", "id": "R6", "param": "resistance", "value": 330}, {"op": "set_param", "id": "R7", "param": "resistance", "value": 3900}]
sigma=156114uV ADC=2.58V P=26.2mW OK
## iter 4: reject — Increase collector load and lower emitter resistance to raise transistor transconductance and midband gain, while keeping the transistor active and LE8 DC unchanged.
ops: [{"op": "set_param", "id": "R7", "param": "resistance", "value": 4700}, {"op": "set_param", "id": "R6", "param": "resistance", "value": 330}]
sigma=118087uV ADC=2.58V P=24.1mW VIOLATIONS: Q1 saturated/active violation (Vc 0.67 Ve 0.59)
## iter 5: reject — Increase collector load modestly to boost AC gain while keeping Q1 safely in the active region.
ops: [{"op": "set_param", "id": "R7", "param": "resistance", "value": 4700}]
sigma=218681uV ADC=2.58V P=21.9mW OK
## iter 6: reject — Increase AC gain by lowering the emitter resistor and adjusting the collector resistor to keep Q1 active, reducing small-signal emitter degeneration and improving noise amplitude at LE8.
ops: [{"op": "set_param", "id": "R6", "param": "resistance", "value": 330}, {"op": "set_param", "id": "R7", "param": "resistance", "value": 2200}]
sigma=200063uV ADC=2.58V P=26.2mW OK
