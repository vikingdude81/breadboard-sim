/*
 * QRNG Live — Seeed XIAO ESP32-C3
 * ---------------------------------
 * Streams conditioned A0 ADC samples over USB serial, one decimal value per
 * line, for the Breadboard Simulator "Live Bench" (Web Serial).
 *
 * Select entropy source by uncommenting ONE of the defines below:
 *
 *   SOURCE_ZENER wiring:
 *     9V → R1(10kΩ) → Zener 5.1V cathode (ZNOISE) → R2(100kΩ) → A0 → R3(10kΩ) → GND
 *     Share GND with 9V supply negative.
 *
 *   SOURCE_BJT wiring:
 *     9V → R1(470kΩ) → 2N2222 base (QNOISE)   emitter → GND   collector → GND
 *     QNOISE → R2(100kΩ) → A0 → R3(10kΩ) → GND
 *     Share GND with 9V supply negative.  Must use 9V (5V won't reach B-E breakdown).
 *
 * Both sources feed A0, so loop() is identical for either source.
 *
 * Also emits periodic status lines (prefixed with '#') with:
 *   - oversampling and sample-rate data
 *   - Von Neumann extractor throughput and bit balance
 *   - health flags to detect dead/stuck noise sources
 *
 * Wiring (matches the in-app QRNG template):
 *   Conditioned stage output (ADC0) --> A0
 *   Shared GND between 9V source domain and XIAO domain
 *   Power the XIAO from USB; share GND with the 9V bias supply's negative.
 *
 * Flash with Arduino IDE (board: "XIAO_ESP32C3"). Open the Live panel in the
 * app, click Connect, and pick this port. USB-CDC ignores the baud value, so
 * throughput is USB-speed regardless of the number below.
 */

// Select entropy source:
// #define SOURCE_ZENER   // R1(10k) → Zener cathode → R2(100k) → A0
#define SOURCE_BJT      // R1(470k) → 2N2222 base → R2(100k) → A0

const int PIN_A0 = A0;

// Raw app compatibility: keep one integer ADC sample per line.
// Internal conditioning for better entropy handling and diagnostics.
const int ADC_BITS = 12;
const int ADC_MAX = (1 << ADC_BITS) - 1;
const int OVERSAMPLE_N = 16;
const unsigned long STATUS_INTERVAL_MS = 1000;

// Health heuristics (tuned for analog QRNG front-ends).
const int MIN_SPAN_COUNTS = 24;         // if lower for long, source may be dead
const int STUCK_RUN_LIMIT = 180;        // repeated same value limit
const float MAX_BIAS_ABS = 0.20f;       // |P(1)-0.5| for raw LSBs

unsigned long lastStatusMs = 0;

// Counters across status window
uint32_t rawSamples = 0;
uint32_t lsbOnes = 0;
uint32_t vnBits = 0;
uint32_t vnOnes = 0;
uint32_t vnPairs = 0;

int minSample = ADC_MAX;
int maxSample = 0;
int lastSample = -1;
uint32_t stuckRun = 0;

// Von Neumann pair state
bool havePrevLsb = false;
uint8_t prevLsb = 0;

int readOversampledA0() {
  uint32_t acc = 0;
  for (int i = 0; i < OVERSAMPLE_N; i++) {
    acc += analogRead(PIN_A0);
  }
  // Rounded average to preserve 12-bit output range.
  return (int)((acc + (OVERSAMPLE_N / 2)) / OVERSAMPLE_N);
}

void updateHealthAndExtractor(int sample) {
  rawSamples++;
  if (sample < minSample) minSample = sample;
  if (sample > maxSample) maxSample = sample;

  if (sample == lastSample) {
    stuckRun++;
  } else {
    stuckRun = 0;
    lastSample = sample;
  }

  uint8_t lsb = (uint8_t)(sample & 0x01);
  lsbOnes += lsb;

  // Von Neumann debias: 01 -> 0, 10 -> 1, drop 00/11.
  if (!havePrevLsb) {
    prevLsb = lsb;
    havePrevLsb = true;
    return;
  }

  vnPairs++;
  if (prevLsb != lsb) {
    uint8_t outBit = (prevLsb == 1 && lsb == 0) ? 1 : 0;
    vnBits++;
    vnOnes += outBit;
  }
  havePrevLsb = false;
}

void emitStatusLine(unsigned long nowMs) {
  if (nowMs - lastStatusMs < STATUS_INTERVAL_MS) return;
  lastStatusMs = nowMs;

  float p1 = rawSamples ? ((float)lsbOnes / (float)rawSamples) : 0.5f;
  float biasAbs = (p1 > 0.5f) ? (p1 - 0.5f) : (0.5f - p1);
  int span = maxSample - minSample;

  bool deadSpan = span < MIN_SPAN_COUNTS;
  bool deadStuck = stuckRun > STUCK_RUN_LIMIT;
  bool skewed = biasAbs > MAX_BIAS_ABS;

  float vnRate = rawSamples ? ((float)vnBits / (float)rawSamples) : 0.0f;
  float vnP1 = vnBits ? ((float)vnOnes / (float)vnBits) : 0.5f;

  Serial.print("#STAT os=");
  Serial.print(OVERSAMPLE_N);
  Serial.print(" raw=");
  Serial.print(rawSamples);
  Serial.print(" span=");
  Serial.print(span);
  Serial.print(" stuck=");
  Serial.print(stuckRun);
  Serial.print(" p1=");
  Serial.print(p1, 4);
  Serial.print(" bias=");
  Serial.print(biasAbs, 4);
  Serial.print(" vnBits=");
  Serial.print(vnBits);
  Serial.print(" vnRate=");
  Serial.print(vnRate, 4);
  Serial.print(" vnP1=");
  Serial.print(vnP1, 4);
  Serial.print(" health=");
  if (!deadSpan && !deadStuck && !skewed) {
    Serial.println("OK");
  } else {
    Serial.print(deadSpan ? "LOW_SPAN" : "-");
    Serial.print(',');
    Serial.print(deadStuck ? "STUCK" : "-");
    Serial.print(',');
    Serial.println(skewed ? "SKEW" : "-");
  }

  // Reset window counters for next reporting interval.
  rawSamples = 0;
  lsbOnes = 0;
  vnBits = 0;
  vnOnes = 0;
  vnPairs = 0;
  minSample = ADC_MAX;
  maxSample = 0;
}

void setup() {
  Serial.begin(460800);
  analogReadResolution(ADC_BITS);         // 0..4095
  analogSetAttenuation(ADC_11db);         // full ~0..3.3V input range

#ifdef SOURCE_BJT
  Serial.println(F("QRNG-LIVE source=BJT"));
#else
  Serial.println(F("QRNG-LIVE source=ZENER"));
#endif
}

void loop() {
  int sample = readOversampledA0();

  // Keep simulator compatibility: one integer ADC sample per line.
  Serial.println(sample);

  updateHealthAndExtractor(sample);
  emitStatusLine(millis());
}
