/**
 * Pre-built circuit layouts that drop straight onto the board (real holes,
 * real nets), ready to simulate and edit.
 *
 * Nets are formed by co-locating pins on the same row-half (cols a–e share
 * node LE{row}); ground pins use 'GND' directly. No wires required.
 */

// Zener-avalanche QRNG bias front-end for a Seeed XIAO ADC.
//   9V → R1(10k) → Zener 5.1V (ZNOISE) → R2(100k) → ADC node ← R3(10k) → GND
//   ZNOISE = LE5, ADC0 = LE8, V9 = LE2.
export function qrngLayout() {
  const components = [
    { id: 'BAT1', type: 'battery', label: '9V Battery', params: { voltage: 9 },
      pin1: { col: 'a', row: 2 }, pin2: { col: 'a', row: 4 },
      nodes: { pos: 'LE2', neg: 'GND' } },

    { id: 'R1', type: 'resistor', label: '10kΩ bias', params: { resistance: 10000 },
      pin1: { col: 'b', row: 2 }, pin2: { col: 'b', row: 5 },
      nodes: { p: 'LE2', n: 'LE5' } },

    { id: 'Z1', type: 'zener', label: 'Zener 5.1V (BZX79-C5V1)',
      params: { vf: 0.7, vz: 5.1, noise_model: 'avalanche' },
      pin1: { col: 'a', row: 5 }, pin2: { col: 'a', row: 7 },
      nodes: { cathode: 'LE5', anode: 'GND' } },

    { id: 'R2', type: 'resistor', label: '100kΩ couple', params: { resistance: 100000 },
      pin1: { col: 'c', row: 5 }, pin2: { col: 'c', row: 8 },
      nodes: { p: 'LE5', n: 'LE8' } },

    { id: 'R3', type: 'resistor', label: '10kΩ pulldown', params: { resistance: 10000 },
      pin1: { col: 'a', row: 8 }, pin2: { col: 'a', row: 10 },
      nodes: { p: 'LE8', n: 'GND' } },

    // XIAO ADC tap (not simulated — shows where A0 lands, on the ADC0 net).
    { id: 'XIAO1', type: 'mcu', label: 'XIAO ESP32-C3',
      params: { model: 'MCU_XIAO_ESP32C3', vcc: 3.3, adc_bits: 12 },
      pin1: { col: 'e', row: 8 }, pin2: { col: 'f', row: 8 },
      nodes: { A0: 'LE8', GND: 'GND', '3V3': 'VCC3V3' } },
  ]

  return { format: 'breadboard-sim', version: 1, components, wires: [] }
}

// Corrected QRNG front-end based on practical feedback:
//  - 9V domain for noise source (zener + bias resistor)
//  - AC coupling into a 2N3904 common-emitter stage
//  - 3.3V domain for collector load / ADC-safe output headroom
//  - Shared ground between both domains
//
// Notes:
//  - The simulator is DC-oriented, so this template captures bias correctness
//    and safe voltage domains; it does not model true avalanche randomness.
export function qrngConditionedLayout() {
  const components = [
    // 9V noise-source supply
    { id: 'BAT9', type: 'battery', label: '9V Noise Supply', params: { voltage: 9 },
      pin1: { col: 'a', row: 2 }, pin2: { col: 'a', row: 4 },
      nodes: { pos: 'V9', neg: 'GND' } },

    // 3.3V domain for amplifier collector load and MCU/ADC domain
    { id: 'BAT3V3', type: 'battery', label: '3.3V ADC Domain', params: { voltage: 3.3 },
      pin1: { col: 'f', row: 2 }, pin2: { col: 'f', row: 4 },
      nodes: { pos: 'V3V3', neg: 'GND' } },

    // Zener source: +9V -> 10k -> zener cathode; anode to ground.
    { id: 'RZ', type: 'resistor', label: '10k Zener Bias', params: { resistance: 10000 },
      pin1: { col: 'b', row: 2 }, pin2: { col: 'b', row: 4 },
      nodes: { p: 'V9', n: 'ZNOISE' } },

    { id: 'Z1', type: 'zener', label: 'Zener 5.1V (corrected)',
      params: { vf: 0.7, vz: 5.1, noise_model: 'avalanche' },
      pin1: { col: 'a', row: 4 }, pin2: { col: 'a', row: 7 },
      nodes: { cathode: 'ZNOISE', anode: 'GND' } },

    // AC coupling from noise node into transistor base bias node.
    // Cap value retained from prior discussions.
    { id: 'CIN', type: 'capacitor', label: '10u AC Couple', params: { capacitance: 10e-6 },
      pin1: { col: 'c', row: 4 }, pin2: { col: 'c', row: 8 },
      nodes: { p: 'ZNOISE', n: 'BPRE' } },

    // Base bias divider in the 3.3V domain.
    { id: 'RBUP', type: 'resistor', label: '100k Base Pull-up', params: { resistance: 100000 },
      pin1: { col: 'd', row: 8 }, pin2: { col: 'd', row: 12 },
      nodes: { p: 'BPRE', n: 'V3V3' } },

    { id: 'RBDN', type: 'resistor', label: '47k Base Pull-down', params: { resistance: 47000 },
      pin1: { col: 'a', row: 8 }, pin2: { col: 'a', row: 13 },
      nodes: { p: 'BPRE', n: 'GND' } },

    // 2N3904 common-emitter stage.
    { id: 'Q1', type: 'bjt', label: '2N3904 Gain Stage',
      params: { bjt_type: 'NPN', hfe: 100, vbe: 0.7 },
      pin1: { col: 'e', row: 8 }, pin2: { col: 'e', row: 9 }, pin3: { col: 'e', row: 10 },
      nodes: { collector: 'ADC0', base: 'BPRE', emitter: 'EMIT' } },

    { id: 'RC', type: 'resistor', label: '2.2k Collector Load', params: { resistance: 2200 },
      pin1: { col: 'd', row: 10 }, pin2: { col: 'd', row: 12 },
      nodes: { p: 'ADC0', n: 'V3V3' } },

    { id: 'RE', type: 'resistor', label: '470 Emitter Degeneration', params: { resistance: 470 },
      pin1: { col: 'c', row: 10 }, pin2: { col: 'c', row: 13 },
      nodes: { p: 'EMIT', n: 'GND' } },

    // Optional visualization anchor of MCU ADC domain.
    { id: 'XIAO1', type: 'mcu', label: 'XIAO ADC Tap (A0)',
      params: { model: 'MCU_XIAO_ESP32C3', vcc: 3.3, adc_bits: 12 },
      pin1: { col: 'e', row: 6 }, pin2: { col: 'f', row: 6 },
      nodes: { A0: 'ADC0', GND: 'GND', '3V3': 'V3V3' } },
  ]

  return { format: 'breadboard-sim', version: 1, components, wires: [] }
}

// Book 1 inspired: Light-activated switch (LDR drives NPN, NPN sinks LED).
// Useful as a baseline for alarm/sensor experiments.
export function lightActivatedSwitchLayout() {
  const components = [
    { id: 'BAT1', type: 'battery', label: '9V Battery', params: { voltage: 9 },
      pin1: { col: 'a', row: 2 }, pin2: { col: 'a', row: 4 },
      nodes: { pos: 'LE2', neg: 'GND' } },

    // Base bias resistor from +9V to transistor base node.
    { id: 'RB1', type: 'resistor', label: 'Base Bias 47k', params: { resistance: 47000 },
      pin1: { col: 'b', row: 2 }, pin2: { col: 'b', row: 6 },
      nodes: { p: 'LE2', n: 'LE6' } },

    // LDR to GND: bright light lowers resistance and pulls base low.
    { id: 'LDR1', type: 'ldr', label: 'LDR Sensor', params: { resistance: 10000, R_dark: 100000, R_light: 1500 },
      pin1: { col: 'c', row: 6 }, pin2: { col: 'c', row: 8 },
      nodes: { p: 'LE6', n: 'GND' } },

    // NPN transistor acting as low-side switch.
    { id: 'Q1', type: 'bjt', label: '2N3904 NPN', params: { bjt_type: 'NPN', hfe: 100, vbe: 0.7 },
      pin1: { col: 'd', row: 6 }, pin2: { col: 'd', row: 10 }, pin3: { col: 'd', row: 12 },
      nodes: { base: 'LE6', collector: 'LE10', emitter: 'GND' } },

    // LED load from +9V through resistor into transistor collector.
    { id: 'RLED1', type: 'resistor', label: 'LED Resistor 1k', params: { resistance: 1000 },
      pin1: { col: 'a', row: 2 }, pin2: { col: 'a', row: 10 },
      nodes: { p: 'LE2', n: 'LE10' } },

    { id: 'LED1', type: 'led', label: 'Output LED', params: { vf: 2.0, color: 'red' },
      pin1: { col: 'e', row: 10 }, pin2: { col: 'e', row: 12 },
      nodes: { anode: 'LE10', cathode: 'GND' } },
  ]

  return { format: 'breadboard-sim', version: 1, components, wires: [] }
}

// Book 1 inspired: Dark-activated switch variant.
// LDR feeds base from +9V while pull-down resistor biases base low in bright light.
export function darkActivatedSwitchLayout() {
  const components = [
    { id: 'BAT1', type: 'battery', label: '9V Battery', params: { voltage: 9 },
      pin1: { col: 'a', row: 2 }, pin2: { col: 'a', row: 4 },
      nodes: { pos: 'LE2', neg: 'GND' } },

    // LDR from +9V to base node: dark increases resistance and raises base bias less aggressively.
    { id: 'LDR1', type: 'ldr', label: 'LDR Sensor', params: { resistance: 30000, R_dark: 200000, R_light: 1200 },
      pin1: { col: 'b', row: 2 }, pin2: { col: 'b', row: 6 },
      nodes: { p: 'LE2', n: 'LE6' } },

    // Pull-down resistor creates brightness threshold behavior.
    { id: 'RB1', type: 'resistor', label: 'Base Pull-down 47k', params: { resistance: 47000 },
      pin1: { col: 'c', row: 6 }, pin2: { col: 'c', row: 8 },
      nodes: { p: 'LE6', n: 'GND' } },

    { id: 'Q1', type: 'bjt', label: '2N3904 NPN', params: { bjt_type: 'NPN', hfe: 100, vbe: 0.7 },
      pin1: { col: 'd', row: 6 }, pin2: { col: 'd', row: 10 }, pin3: { col: 'd', row: 12 },
      nodes: { base: 'LE6', collector: 'LE10', emitter: 'GND' } },

    { id: 'RLED1', type: 'resistor', label: 'LED Resistor 1k', params: { resistance: 1000 },
      pin1: { col: 'a', row: 2 }, pin2: { col: 'a', row: 10 },
      nodes: { p: 'LE2', n: 'LE10' } },

    { id: 'LED1', type: 'led', label: 'Output LED', params: { vf: 2.2, color: 'green' },
      pin1: { col: 'e', row: 10 }, pin2: { col: 'e', row: 12 },
      nodes: { anode: 'LE10', cathode: 'GND' } },
  ]

  return { format: 'breadboard-sim', version: 1, components, wires: [] }
}
