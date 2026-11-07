/**
 * Seeed Studio component definitions with full pin mappings.
 * Each board includes physical form factor (7 rows × 6 cols for XIAO/similar)
 * and comprehensive pin definitions with numbers, types, and I/O modes.
 *
 * Pin Types (from KiCad ERC):
 *  - POWER_OUT: Drives power (VCC, VBUS outputs)
 *  - POWER_IN:  Receives power (GND, VSS inputs)
 *  - OUTPUT:    Signal driver (GPIO output, I2C SDA/SCL actively driven)
 *  - INPUT:     Signal receiver (ADC, digital input)
 *  - PASSIVE:   Bidirectional (GPIO in both modes)
 *  - NC:        Intentionally unconnected
 *
 * I/O Modes: 'digital', 'analog', 'spi', 'i2c', 'uart', 'pwm', 'jtag'
 */

export const SEEED_COMPONENTS = {
  XIAO_ESP32_C3: {
    model: 'XIAO_ESP32_C3',
    label: 'XIAO ESP32-C3',
    manufacturer: 'Seeed Studio',
    description: 'Ultra-small WiFi + Bluetooth microcontroller',
    formFactor: {
      type: 'breakout',
      rows: 7,
      cols: 6,
      spacing_mm: 2.54,
      width_mm: 22,
      height_mm: 17,
      pinPositionStyle: '2-rows-face-each-other',
      usbPosition: 'top', // USB-C at top
      usbType: 'USB-C',
    },
    pins: {
      // Left side (top to bottom when looking at USB at top)
      '5V': {
        pinNumber: 1,
        type: 'POWER_OUT',
        function: 'USB 5V power input (when powered via USB)',
        modes: ['power'],
        breadboardPosition: { col: 'a', row: 1 },
      },
      GND: {
        pinNumber: 2,
        type: 'POWER_IN',
        function: 'Ground',
        modes: ['ground'],
        breadboardPosition: { col: 'a', row: 2 },
      },
      D0: {
        pinNumber: 3,
        type: 'PASSIVE',
        function: 'GPIO0 / I2C SDA (GPIO1 is SCL) / Serial RX',
        modes: ['digital', 'i2c', 'uart'],
        breadboardPosition: { col: 'a', row: 3 },
      },
      D1: {
        pinNumber: 4,
        type: 'PASSIVE',
        function: 'GPIO1 / I2C SCL',
        modes: ['digital', 'i2c', 'uart'],
        breadboardPosition: { col: 'a', row: 4 },
      },
      D2: {
        pinNumber: 5,
        type: 'PASSIVE',
        function: 'GPIO2 / ADC0 / SPI MOSI',
        modes: ['digital', 'analog', 'spi'],
        breadboardPosition: { col: 'a', row: 5 },
      },
      D3: {
        pinNumber: 6,
        type: 'PASSIVE',
        function: 'GPIO3 / ADC1 / SPI MISO',
        modes: ['digital', 'analog', 'spi'],
        breadboardPosition: { col: 'a', row: 6 },
      },
      D4: {
        pinNumber: 7,
        type: 'PASSIVE',
        function: 'GPIO4 / ADC3 / SPI SCK',
        modes: ['digital', 'analog', 'spi', 'pwm'],
        breadboardPosition: { col: 'a', row: 7 },
      },

      // Right side (top to bottom when looking at USB at top)
      '3V3': {
        pinNumber: 8,
        type: 'POWER_OUT',
        function: '3.3V regulated power output',
        modes: ['power'],
        breadboardPosition: { col: 'f', row: 1 },
      },
      GND_R: {
        pinNumber: 9,
        type: 'POWER_IN',
        function: 'Ground (right side)',
        modes: ['ground'],
        breadboardPosition: { col: 'f', row: 2 },
      },
      D5: {
        pinNumber: 10,
        type: 'PASSIVE',
        function: 'GPIO5 / ADC2 / SPI CS / PWM',
        modes: ['digital', 'analog', 'spi', 'pwm'],
        breadboardPosition: { col: 'f', row: 3 },
      },
      D6: {
        pinNumber: 11,
        type: 'PASSIVE',
        function: 'GPIO6 / JTAG / PWM',
        modes: ['digital', 'jtag', 'pwm'],
        breadboardPosition: { col: 'f', row: 4 },
      },
      D7: {
        pinNumber: 12,
        type: 'PASSIVE',
        function: 'GPIO7 / JTAG',
        modes: ['digital', 'jtag'],
        breadboardPosition: { col: 'f', row: 5 },
      },
      D8: {
        pinNumber: 13,
        type: 'PASSIVE',
        function: 'GPIO8 / JTAG',
        modes: ['digital', 'jtag'],
        breadboardPosition: { col: 'f', row: 6 },
      },
      D9: {
        pinNumber: 14,
        type: 'PASSIVE',
        function: 'GPIO9 / JTAG',
        modes: ['digital', 'jtag'],
        breadboardPosition: { col: 'f', row: 7 },
      },
    },
    specs: {
      processor: 'ESP32-C3 (RISC-V single core @ 160MHz)',
      ram: '400 KB SRAM',
      flash: '4 MB',
      adc: '6-channel 12-bit',
      pwm: '6-channel',
      wifi: '802.11 b/g/n',
      ble: 'Bluetooth 5.0',
      voltage: '3.3V logic',
      maxCurrent: '500mA (USB)',
    },
  },

  XIAO_ESP32_S3: {
    model: 'XIAO_ESP32_S3',
    label: 'XIAO ESP32-S3',
    manufacturer: 'Seeed Studio',
    description: 'Compact dual-core WiFi + Bluetooth microcontroller',
    formFactor: {
      type: 'breakout',
      rows: 7,
      cols: 6,
      spacing_mm: 2.54,
      width_mm: 22,
      height_mm: 17,
      pinPositionStyle: '2-rows-face-each-other',
      usbPosition: 'top',
      usbType: 'USB-C',
    },
    pins: {
      '5V': {
        pinNumber: 1,
        type: 'POWER_OUT',
        function: 'USB 5V power input',
        modes: ['power'],
        breadboardPosition: { col: 'a', row: 1 },
      },
      GND: {
        pinNumber: 2,
        type: 'POWER_IN',
        function: 'Ground',
        modes: ['ground'],
        breadboardPosition: { col: 'a', row: 2 },
      },
      D0: {
        pinNumber: 3,
        type: 'PASSIVE',
        function: 'GPIO0 / I2C SDA',
        modes: ['digital', 'i2c', 'uart'],
        breadboardPosition: { col: 'a', row: 3 },
      },
      D1: {
        pinNumber: 4,
        type: 'PASSIVE',
        function: 'GPIO1 / I2C SCL',
        modes: ['digital', 'i2c'],
        breadboardPosition: { col: 'a', row: 4 },
      },
      D2: {
        pinNumber: 5,
        type: 'PASSIVE',
        function: 'GPIO2 / ADC1',
        modes: ['digital', 'analog'],
        breadboardPosition: { col: 'a', row: 5 },
      },
      D3: {
        pinNumber: 6,
        type: 'PASSIVE',
        function: 'GPIO42',
        modes: ['digital'],
        breadboardPosition: { col: 'a', row: 6 },
      },
      D4: {
        pinNumber: 7,
        type: 'PASSIVE',
        function: 'GPIO41',
        modes: ['digital'],
        breadboardPosition: { col: 'a', row: 7 },
      },
      '3V3': {
        pinNumber: 8,
        type: 'POWER_OUT',
        function: '3.3V regulated power output',
        modes: ['power'],
        breadboardPosition: { col: 'f', row: 1 },
      },
      GND_R: {
        pinNumber: 9,
        type: 'POWER_IN',
        function: 'Ground (right side)',
        modes: ['ground'],
        breadboardPosition: { col: 'f', row: 2 },
      },
      D5: {
        pinNumber: 10,
        type: 'PASSIVE',
        function: 'GPIO40',
        modes: ['digital'],
        breadboardPosition: { col: 'f', row: 3 },
      },
      D6: {
        pinNumber: 11,
        type: 'PASSIVE',
        function: 'GPIO39',
        modes: ['digital'],
        breadboardPosition: { col: 'f', row: 4 },
      },
      D7: {
        pinNumber: 12,
        type: 'PASSIVE',
        function: 'GPIO38',
        modes: ['digital'],
        breadboardPosition: { col: 'f', row: 5 },
      },
      D8: {
        pinNumber: 13,
        type: 'PASSIVE',
        function: 'GPIO37',
        modes: ['digital'],
        breadboardPosition: { col: 'f', row: 6 },
      },
      D9: {
        pinNumber: 14,
        type: 'PASSIVE',
        function: 'GPIO36',
        modes: ['digital'],
        breadboardPosition: { col: 'f', row: 7 },
      },
    },
    specs: {
      processor: 'ESP32-S3 (dual core @ 240MHz)',
      ram: '512 KB SRAM',
      flash: '8 MB',
      adc: '12-channel 12-bit',
      pwm: '8-channel',
      wifi: '802.11 b/g/n',
      ble: 'Bluetooth 5.0',
      voltage: '3.3V logic',
      maxCurrent: '500mA (USB)',
    },
  },

  XIAO_SAMD21: {
    model: 'XIAO_SAMD21',
    label: 'XIAO SAMD21',
    manufacturer: 'Seeed Studio',
    description: 'Compact ARM Cortex-M0+ microcontroller',
    formFactor: {
      type: 'breakout',
      rows: 7,
      cols: 6,
      spacing_mm: 2.54,
      width_mm: 22,
      height_mm: 17,
      usbPosition: 'top',
      usbType: 'USB-C',
    },
    pins: {
      '5V': {
        pinNumber: 1,
        type: 'POWER_OUT',
        function: 'USB 5V power input',
        modes: ['power'],
        breadboardPosition: { col: 'a', row: 1 },
      },
      GND: {
        pinNumber: 2,
        type: 'POWER_IN',
        function: 'Ground',
        modes: ['ground'],
        breadboardPosition: { col: 'a', row: 2 },
      },
      D0: {
        pinNumber: 3,
        type: 'PASSIVE',
        function: 'GPIO / SDA',
        modes: ['digital', 'i2c'],
        breadboardPosition: { col: 'a', row: 3 },
      },
      D1: {
        pinNumber: 4,
        type: 'PASSIVE',
        function: 'GPIO / SCL',
        modes: ['digital', 'i2c'],
        breadboardPosition: { col: 'a', row: 4 },
      },
      D2: {
        pinNumber: 5,
        type: 'PASSIVE',
        function: 'GPIO',
        modes: ['digital', 'analog'],
        breadboardPosition: { col: 'a', row: 5 },
      },
      D3: {
        pinNumber: 6,
        type: 'PASSIVE',
        function: 'GPIO',
        modes: ['digital'],
        breadboardPosition: { col: 'a', row: 6 },
      },
      D4: {
        pinNumber: 7,
        type: 'PASSIVE',
        function: 'GPIO',
        modes: ['digital'],
        breadboardPosition: { col: 'a', row: 7 },
      },
      '3V3': {
        pinNumber: 8,
        type: 'POWER_OUT',
        function: '3.3V regulated power output',
        modes: ['power'],
        breadboardPosition: { col: 'f', row: 1 },
      },
      GND_R: {
        pinNumber: 9,
        type: 'POWER_IN',
        function: 'Ground (right side)',
        modes: ['ground'],
        breadboardPosition: { col: 'f', row: 2 },
      },
      D5: {
        pinNumber: 10,
        type: 'PASSIVE',
        function: 'GPIO',
        modes: ['digital'],
        breadboardPosition: { col: 'f', row: 3 },
      },
      D6: {
        pinNumber: 11,
        type: 'PASSIVE',
        function: 'GPIO',
        modes: ['digital'],
        breadboardPosition: { col: 'f', row: 4 },
      },
      D7: {
        pinNumber: 12,
        type: 'PASSIVE',
        function: 'GPIO',
        modes: ['digital'],
        breadboardPosition: { col: 'f', row: 5 },
      },
      D8: {
        pinNumber: 13,
        type: 'PASSIVE',
        function: 'GPIO',
        modes: ['digital'],
        breadboardPosition: { col: 'f', row: 6 },
      },
      D9: {
        pinNumber: 14,
        type: 'PASSIVE',
        function: 'GPIO',
        modes: ['digital'],
        breadboardPosition: { col: 'f', row: 7 },
      },
    },
    specs: {
      processor: 'ARM Cortex-M0+ @ 48MHz',
      ram: '32 KB SRAM',
      flash: '256 KB',
      adc: '6-channel 10-bit',
      pwm: 'Hardware PWM',
      voltage: '3.3V logic',
      maxCurrent: '500mA (USB)',
    },
  },
}

/**
 * Get a seeed component definition by model name
 */
export function getSeeedComponent(modelName) {
  return SEEED_COMPONENTS[modelName]
}

/**
 * List all available Seeed component models
 */
export function listSeeedModels() {
  return Object.keys(SEEED_COMPONENTS)
}

/**
 * Get all pins for a Seeed component as a flat array
 */
export function getSeeedPins(modelName) {
  const comp = getSeeedComponent(modelName)
  if (!comp) return []
  return Object.entries(comp.pins).map(([name, pinDef]) => ({
    name,
    ...pinDef,
  }))
}
