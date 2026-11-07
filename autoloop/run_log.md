# Autonomous design run
baseline: sigma=628uV ADC=0.46V P=3.5mW OK

## iter 1: ACCEPT — Lower R2 to increase the divider ratio and pass more zener noise to LE8 while keeping the ADC DC safely below 2.95 V.
ops: [{"op": "set_param", "id": "R2", "param": "resistance", "value": 10000}]
sigma=3454uV ADC=2.55V P=3.5mW OK
## iter 2: reject — Lower the divider resistances and raise the tap ratio to increase ADC noise while keeping the DC tap near 2.8 V.
ops: [{"op": "set_param", "id": "R2", "param": "resistance", "value": 820}, {"op": "set_param", "id": "R3", "param": "resistance", "value": 1000}]
sigma=0uV ADC=0.76V P=6.8mW VIOLATIONS: Z1 not in breakdown (1.385785V)
## iter 3: reject — Lower R2 and R3 to reduce ADC source impedance and raise signal at the tap while keeping the divider midpoint at about 2.55 V and leaving R1 unchanged to keep Z1 in breakdown.
ops: [{"op": "set_param", "id": "R2", "param": "resistance", "value": 4700}, {"op": "set_param", "id": "R3", "param": "resistance", "value": 4700}]
sigma=0uV ADC=2.18V P=4.2mW VIOLATIONS: Z1 not in breakdown (4.360804V)
## iter 4: reject — Lower the divider resistances to reduce ADC source impedance while also lowering R1 to keep Z1 solidly in breakdown.
ops: [{"op": "set_param", "id": "R1", "param": "resistance", "value": 6800}, {"op": "set_param", "id": "R2", "param": "resistance", "value": 6800}, {"op": "set_param", "id": "R3", "param": "resistance", "value": 6800}]
sigma=3454uV ADC=2.55V P=5.2mW OK
## iter 5: reject — Lower both divider resistors while slightly increasing R3/R2 to raise the ADC noise tap amplitude and reduce source impedance without exceeding the guard band.
ops: [{"op": "set_param", "id": "R2", "param": "resistance", "value": 4700}, {"op": "set_param", "id": "R3", "param": "resistance", "value": 6200}]
sigma=0uV ADC=2.67V P=3.9mW VIOLATIONS: Z1 not in breakdown (4.693755V)
## iter 6: ACCEPT — Increase the zener bias current and raise the divider ratio with lower divider resistances to boost ADC noise while keeping ADC DC safely below 2.95 V.
ops: [{"op": "set_param", "id": "R1", "param": "resistance", "value": 4700}, {"op": "set_param", "id": "R2", "param": "resistance", "value": 5600}, {"op": "set_param", "id": "R3", "param": "resistance", "value": 7500}]
sigma=3955uV ADC=2.92V P=7.5mW OK
