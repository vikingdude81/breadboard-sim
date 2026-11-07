# amp — validated champion (autoloop → Flux handoff)

Design goal and constraints:
Per-task intent (paste alongside the attached netlist/BOM into Flux Agent):

- qrng: Zener avalanche noise source, raw divider tap to XIAO ESP32-C6 pad D0 (GPIO1/ADC1_CH0). Noise is the PRODUCT — do not filter it. Keep ADC pin DC 0.30–2.95 V; use 1% resistors. No switching regulators near the analog island.
- amp: Zener noise → 2N3904 common-emitter conditioner (emitter bypass C3 = the gain multiplier) → biased tap at ~2.6 V into XIAO D0. Output swing ~±0.8 V; must never exceed 0–3.3 V at the pin. Keep collector node short, away from digital traces.
- light: LDR + 2N3904 light switch; OUT pulled to a ≤2.95 V rail for direct MCU digital input. Occupancy/light gate for the CSI presence system.

All tasks: Seeed XIAO ESP32-C6 as U1 footprint (2.54 mm header, 2×3 pads). 9 V input via battery clip or boost module header. Board target: 45×35 mm, 2-layer, JLCPCB-ready.


Topology (15 parts), net table:

- net **BASE**: C1.n, R4.n, R5.p, Q1.base
- net **COL**: Q1.collector, R7.n, C2.p
- net **EMIT**: Q1.emitter, R6.p, C3.p, C4.p
- net **GND**: BAT1.neg, Z1.anode, R5.n, R6.n, R9.n, XIAO1.GND, C3.n, C4.n
- net **LE2**: BAT1.pos, R1.p, R7.p, R8.p
- net **LE5**: R1.n, Z1.cathode, C1.p, R4.p
- net **LE8**: C2.n, R8.n, R9.p, XIAO1.A0
- net **VCC3V3**: XIAO1.3V3

This exact netlist converged in transient + ±5% Monte-Carlo (80 draws).
Board requirements: single-sided OK, keep zener/ADC analog islands tight,
ADC tap routed away from digital, star ground at battery negative.

After import please: run ERC, route the board, then prepare Gerbers and a JLCPCB quote.