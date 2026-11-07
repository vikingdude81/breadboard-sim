# Design lab: light
baseline: margin=0.78V Vlight=2.90V Vdark=0.02V P=0.8mW OK

## iter 1: ACCEPT — Lowering R1 increases available base current in the dark case, driving Q1 deeper into saturation and reducing the dark-state collector voltage without affecting the light-state output.
ops: [{"op": "set_param", "id": "R1", "param": "resistance", "value": 47000}]
margin=0.79V Vlight=2.90V Vdark=0.01V P=1.7mW OK
## iter 2: ACCEPT — Increase base drive and reduce collector load to deepen dark saturation while keeping the light-state transistor firmly off and OUT MCU-safe.
ops: [{"op": "set_param", "id": "R1", "param": "resistance", "value": 33000}, {"op": "set_param", "id": "R2", "param": "resistance", "value": 470}, {"op": "set_param", "id": "R3", "param": "resistance", "value": 10000}, {"op": "set_param", "id": "Q1", "param": "hfe", "value": 150}]
margin=0.80V Vlight=2.89V Vdark=0.00V P=2.3mW OK
## iter 3: reject — Lower R2 and R3, slightly reduce R1, and raise hfe to deepen dark saturation while keeping light-state FB below Vbe and OUT within 2.95 V.
ops: [{"op": "set_param", "id": "R1", "param": "resistance", "value": 30000}, {"op": "set_param", "id": "R2", "param": "resistance", "value": 220}, {"op": "set_param", "id": "R3", "param": "resistance", "value": 4700}, {"op": "set_param", "id": "Q1", "param": "hfe", "value": 200}]
margin=0.80V Vlight=2.88V Vdark=0.00V P=2.5mW OK
## iter 4: reject — Increase the 2.9 V rail slightly and improve base drive/saturation margin so the light-state voltage can rise toward the 2.95 V ceiling while keeping the dark-state collector at ~0 V.
ops: [{"op": "set_param", "id": "BAT2", "param": "voltage", "value": 2.94}, {"op": "set_param", "id": "R1", "param": "resistance", "value": 22000.0}, {"op": "set_param", "id": "R2", "param": "resistance", "value": 330.0}, {"op": "set_param", "id": "Q1", "param": "hfe", "value": 220.0}]
margin=-1.99V Vlight=0.01V Vdark=0.00V P=4.3mW VIOLATIONS: OUT 0.01V too low at light (switch not off?)
## iter 5: ACCEPT — Increase Q1 current gain to improve dark-state saturation margin without disturbing the light-state high level.
ops: [{"op": "set_param", "id": "Q1", "param": "hfe", "value": 300}]
margin=0.80V Vlight=2.89V Vdark=0.00V P=2.3mW OK
## iter 6: reject — 
ops: []
margin=0.80V Vlight=2.89V Vdark=0.00V P=2.3mW OK
