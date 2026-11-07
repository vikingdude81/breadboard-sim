# light — validated champion (autoloop → Flux handoff)

Design goal and constraints:
Per-task intent (paste alongside the attached netlist/BOM into Flux Agent):

- qrng: Zener avalanche noise source, raw divider tap to XIAO ESP32-C6 pad D0 (GPIO1/ADC1_CH0). Noise is the PRODUCT — do not filter it. Keep ADC pin DC 0.30–2.95 V; use 1% resistors. No switching regulators near the analog island.
- amp: Zener noise → 2N3904 common-emitter conditioner (emitter bypass C3 = the gain multiplier) → biased tap at ~2.6 V into XIAO D0. Output swing ~±0.8 V; must never exceed 0–3.3 V at the pin. Keep collector node short, away from digital traces.
- light: LDR + 2N3904 light switch; OUT pulled to a ≤2.95 V rail for direct MCU digital input. Occupancy/light gate for the CSI presence system.

All tasks: Seeed XIAO ESP32-C6 as U1 footprint (2.54 mm header, 2×3 pads). 9 V input via battery clip or boost module header. Board target: 45×35 mm, 2-layer, JLCPCB-ready.


Topology (8 parts), net table:

- net **BASE**: R2.n, Q1.base
- net **FB**: R1.n, LDR1.p, R2.p
- net **GND**: BAT1.neg, BAT2.neg, LDR1.n, Q1.emitter, XIAO1.GND
- net **LE2**: BAT1.pos, R1.p
- net **OUT**: Q1.collector, R3.n, XIAO1.A0
- net **RAIL3**: BAT2.pos, R3.p
- net **VCC3V3**: XIAO1.3V3

This exact netlist converged in transient + ±5% Monte-Carlo (80 draws).
Board requirements: single-sided OK, keep zener/ADC analog islands tight,
ADC tap routed away from digital, star ground at battery negative.

After import please: run ERC, route the board, then prepare Gerbers and a JLCPCB quote.