Per-task intent (paste alongside the attached netlist/BOM into Flux Agent):

- qrng: Zener avalanche noise source, raw divider tap to XIAO ESP32-C6 pad D0 (GPIO1/ADC1_CH0). Noise is the PRODUCT — do not filter it. Keep ADC pin DC 0.30–2.95 V; use 1% resistors. No switching regulators near the analog island.
- amp: Zener noise → 2N3904 common-emitter conditioner (emitter bypass C3 = the gain multiplier) → biased tap at ~2.6 V into XIAO D0. Output swing ~±0.8 V; must never exceed 0–3.3 V at the pin. Keep collector node short, away from digital traces.
- light: LDR + 2N3904 light switch; OUT pulled to a ≤2.95 V rail for direct MCU digital input. Occupancy/light gate for the CSI presence system.

All tasks: Seeed XIAO ESP32-C6 as U1 footprint (2.54 mm header, 2×3 pads). 9 V input via battery clip or boost module header. Board target: 45×35 mm, 2-layer, JLCPCB-ready.
