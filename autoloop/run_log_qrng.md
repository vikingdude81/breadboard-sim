# Design lab: qrng
baseline: sigma=628uV ADC=0.46V P=3.5mW OK

## iter 1: ACCEPT — Increase the divider ratio toward the guard band to raise ADC noise, while lowering R1 to keep the zener properly biased.
ops: [{"op": "set_param", "id": "R2", "param": "resistance", "value": 7500}, {"op": "set_param", "id": "R1", "param": "resistance", "value": 4700}]
sigma=3947uV ADC=2.91V P=7.5mW OK
## iter 2: ACCEPT — Lower the divider resistances to reduce source impedance while slightly increasing R3/(R2+R3), and reduce R1 a bit to keep the zener properly biased.
ops: [{"op": "set_param", "id": "R2", "param": "resistance", "value": 3100}, {"op": "set_param", "id": "R3", "param": "resistance", "value": 4200}, {"op": "set_param", "id": "R1", "param": "resistance", "value": 4300}]
sigma=3974uV ADC=2.93V P=8.2mW OK
## iter 3: ACCEPT — Lower the divider resistances and slightly raise the lower/upper ratio to push the ADC DC near the 2.95 V guard band while keeping the zener lightly biased.
ops: [{"op": "set_param", "id": "R2", "param": "resistance", "value": 2830}, {"op": "set_param", "id": "R3", "param": "resistance", "value": 3870}, {"op": "set_param", "id": "R1", "param": "resistance", "value": 4000}]
sigma=3990uV ADC=2.95V P=8.8mW OK
## iter 4: ACCEPT — Slightly lower both divider resistances and increase the divider ratio to the maximum allowed while keeping the ADC DC at the 2.95 V guard limit.
ops: [{"op": "set_param", "id": "R2", "param": "resistance", "value": 2500}, {"op": "set_param", "id": "R3", "param": "resistance", "value": 3423}]
sigma=3992uV ADC=2.95V P=8.8mW OK
## iter 5: ACCEPT — Lower R2 and R3 slightly to reduce divider source impedance while keeping the ADC voltage just under 2.95 V and preserving enough zener current.
ops: [{"op": "set_param", "id": "R2", "param": "resistance", "value": 2400.0}, {"op": "set_param", "id": "R3", "param": "resistance", "value": 3290.0}]
sigma=3994uV ADC=2.95V P=8.8mW OK
## iter 6: ACCEPT — Raise the divider ratio slightly while reducing R2/R3 impedances and lower R1 enough to keep the zener properly biased.
ops: [{"op": "set_param", "id": "R1", "param": "resistance", "value": 2700}, {"op": "set_param", "id": "R2", "param": "resistance", "value": 1800}, {"op": "set_param", "id": "R3", "param": "resistance", "value": 2469}]
sigma=3995uV ADC=2.95V P=13.0mW OK
