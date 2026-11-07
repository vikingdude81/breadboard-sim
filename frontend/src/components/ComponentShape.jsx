import { Group, Rect, Circle, Line, Text, Arrow } from 'react-konva'
import useStore from '../store'

// Vivid colors — readable on the cream/white board background
const TYPE_COLOR = {
  resistor:  '#b45309',  // amber-700
  led:       '#ca8a04',  // yellow-600 (body; glow overrides when on)
  zener:     '#6d28d9',  // violet-700
  diode:     '#0369a1',  // sky-700
  bjt:       '#15803d',  // green-700
  battery:   '#1d4ed8',  // blue-700
  capacitor: '#b45309',  // amber-700
  switch:    '#475569',  // slate-600
  button:    '#334155',  // slate-700
  mcu:       '#0f766e',  // teal-700
  ic:        '#374151',  // gray-700
}

const LED_GLOW = {
  red: '#ff4444', green: '#44ff44', blue: '#4488ff',
  yellow: '#ffff44', white: '#ffffff', infrared: '#550000',
}

export default function ComponentShape({ comp, simResult, nodeMap = (n) => n, holeXY, flowPhase = 0, showPowerFlow = false }) {
  const setSelected = useStore(s => s.setSelectedComponent)
  const changeParam = useStore(s => s.changeParam)
  const selected = useStore(s => s.selectedComponentId) === comp.id

  const p1 = holeXY(comp.pin1.col, comp.pin1.row)
  const p2 = comp.pin2 ? holeXY(comp.pin2.col, comp.pin2.row) : p1
  const p3 = comp.pin3 ? holeXY(comp.pin3.col, comp.pin3.row) : p2
  const p4 = comp.pin4 ? holeXY(comp.pin4.col, comp.pin4.row) : null
  const p5 = comp.pin5 ? holeXY(comp.pin5.col, comp.pin5.row) : null

  const mx = (p1.x + p2.x) / 2
  const my = (p1.y + p2.y) / 2
  const color = TYPE_COLOR[comp.type] || '#6b7280'

  const ledState = simResult?.led_states?.[comp.id]
  const ledOn = ledState?.on
  const ledGlow = LED_GLOW[comp.params?.color] || '#fbbf24'

  const nodeV = (nodeKey) => {
    const n = comp.nodes?.[nodeKey]
    return n ? simResult?.node_voltages?.[nodeMap(n)] : undefined
  }

  const pinPoints = [p1, p2, p3, p4, p5].filter(Boolean)
  const pinVoltages = Object.keys(comp.nodes || {}).map(nodeV).filter(v => v !== undefined)
  const hasPower = pinVoltages.some(v => Math.abs(v) > 0.1)
  const pulse = 0.4 + 0.25 * Math.sin(flowPhase / 12)
  const glowColor = (() => {
    const maxV = pinVoltages.reduce((m, v) => (Math.abs(v) > Math.abs(m) ? v : m), 0)
    if (maxV >= 0.1) return '#f59e0b'
    if (maxV <= -0.1) return '#60a5fa'
    return '#22c55e'
  })()

  const flowArrow = (() => {
    if (!pinPoints.length || !pinVoltages.length) return null
    const entries = Object.entries(comp.nodes || {})
      .map(([pinName, node], idx) => ({ pinName, node, point: pinPoints[idx], v: nodeV(pinName) }))
      .filter(item => item.point && item.v !== undefined)
    if (entries.length < 2) return null
    const high = entries.reduce((best, item) => (item.v > best.v ? item : best), entries[0])
    const low  = entries.reduce((best, item) => (item.v < best.v ? item : best), entries[0])
    if (Math.abs(high.v - low.v) < 0.15) return null
    return { from: high.point, to: low.point, highV: high.v, lowV: low.v }
  })()

  const handlePartClick = (e) => {
    e.cancelBubble = true

    if (comp.type === 'switch') {
      const isClosed = Boolean(comp.params?.closed ?? true)
      changeParam(comp.id, 'closed', !isClosed)
    }

    if (comp.type === 'button') {
      // Momentary pulse: press now, release shortly after.
      changeParam(comp.id, 'pressed', true)
      setTimeout(() => changeParam(comp.id, 'pressed', false), 140)
    }

    setSelected(comp.id)
  }

  return (
    <Group onClick={handlePartClick}
           onTap={handlePartClick}>

      {/* Selection highlight */}
      {selected && (
        <Circle x={mx} y={my} radius={24} fill="#3b82f6" opacity={0.12}
                stroke="#3b82f6" strokeWidth={1.5} dash={[4, 3]} />
      )}

      {/* Power-flow highlight */}
      {showPowerFlow && hasPower && (
        <Circle x={mx} y={my} radius={28}
                fill="none"
                stroke={glowColor}
                strokeWidth={2 + (pulse * 1.5)}
                opacity={0.18 + pulse * 0.18}
                dash={[6, 4]}
                dashOffset={-flowPhase * 2}
                shadowColor={glowColor}
                shadowBlur={10}
                shadowOpacity={0.35} />
      )}

      {/* Lead wire from pin1 to body */}
      <Line points={[p1.x, p1.y, mx, my - 8]}
            stroke="#9ca3af" strokeWidth={2} lineCap="round" />
      {/* Lead wire from body to pin2 */}
      <Line points={[mx, my + 8, p2.x, p2.y]}
            stroke="#9ca3af" strokeWidth={2} lineCap="round" />

      {/* ── Body shapes ── */}

      {comp.type === 'resistor' && (
        <Group>
          <Rect x={mx - 14} y={my - 7} width={28} height={14}
                fill={color} cornerRadius={3}
                stroke="#7c2d12" strokeWidth={1.5} />
          {/* Color band stripes */}
          {[6, 10, 14, 18].map((ox, i) => (
            <Rect key={i} x={mx - 14 + ox} y={my - 7} width={2} height={14}
                  fill={['#f97316','#fbbf24','#4ade80','#a78bfa'][i]}
                  opacity={0.8} />
          ))}
        </Group>
      )}

      {comp.type === 'capacitor' && (
        <Group>
          <Rect x={mx - 8} y={my - 10} width={16} height={20}
                fill={color} cornerRadius={2} stroke="#78350f" strokeWidth={1} />
          <Line points={[mx - 5, my - 2, mx + 5, my - 2]}
                stroke="white" strokeWidth={2} />
          <Line points={[mx, my - 5, mx, my + 1]}
                stroke="white" strokeWidth={2} />
          <Line points={[mx - 5, my + 3, mx + 5, my + 3]}
                stroke="white" strokeWidth={2} />
        </Group>
      )}

      {comp.type === 'led' && (
        <Group>
          {/* LED anode-to-cathode: triangle pointing down (current flows down) */}
          <Line
            points={[mx - 9, my - 8,  mx + 9, my - 8,
                     mx,     my + 8,   mx - 9, my - 8]}
            closed fill={ledOn ? ledGlow : color}
            stroke={ledOn ? ledGlow : color} strokeWidth={1}
          />
          {/* Cathode bar */}
          <Line points={[mx - 9, my + 8, mx + 9, my + 8]}
                stroke={ledOn ? ledGlow : color} strokeWidth={2.5} />
          {/* Glow when on */}
          {ledOn && (
            <Circle x={mx} y={my} radius={18}
                    fill={ledGlow} opacity={0.2} />
          )}
          {/* Emission arrows */}
          {ledOn && (
            <>
              <Arrow points={[mx + 10, my - 4, mx + 18, my - 12]}
                     stroke={ledGlow} fill={ledGlow}
                     strokeWidth={1.5} pointerLength={5} pointerWidth={4} />
              <Arrow points={[mx + 13, my + 2, mx + 21, my - 6]}
                     stroke={ledGlow} fill={ledGlow}
                     strokeWidth={1.5} pointerLength={5} pointerWidth={4} />
            </>
          )}
        </Group>
      )}

      {comp.type === 'zener' && (
        <Group>
          <Line
            points={[mx - 9, my - 8,  mx + 9, my - 8,
                     mx,     my + 8,   mx - 9, my - 8]}
            closed fill={color} stroke={color} strokeWidth={1}
          />
          {/* Zener bent cathode */}
          <Line points={[mx - 12, my + 8, mx + 9, my + 8, mx + 12, my + 5]}
                stroke={color} strokeWidth={2.5} lineCap="round" lineJoin="round" />
          <Text x={mx + 13} y={my - 4} text={`${comp.params?.vz}V`}
                fontSize={8} fill="#c4b5fd" />
        </Group>
      )}

      {comp.type === 'diode' && (
        <Group>
          <Line
            points={[mx - 9, my - 8,  mx + 9, my - 8,
                     mx,     my + 8,   mx - 9, my - 8]}
            closed fill={color} stroke={color} strokeWidth={1}
          />
          <Line points={[mx - 9, my + 8, mx + 9, my + 8]}
                stroke={color} strokeWidth={2.5} />
        </Group>
      )}

      {comp.type === 'bjt' && (
        <Group>
          {/* Extra lead for pin3 */}
          <Line points={[p2.x, p2.y, mx, my]} stroke="#9ca3af" strokeWidth={2} />
          <Line points={[p3.x, p3.y, mx, (my + p3.y) / 2]}
                stroke="#9ca3af" strokeWidth={2} />
          <Circle x={mx} y={my} radius={16}
                  fill={color} stroke="#166534" strokeWidth={1.5} />
          <Text x={mx - 10} y={my - 6}
                text={comp.params?.bjt_type || 'NPN'}
                fontSize={9} fill="white" fontStyle="bold" />
          {/* B / C / E labels */}
          <Text x={p1.x + 2} y={p1.y - 10} text="B" fontSize={8} fill="#15803d" />
          <Text x={p2.x + 2} y={p2.y - 10} text="C" fontSize={8} fill="#15803d" />
          <Text x={p3.x + 2} y={p3.y - 10} text="E" fontSize={8} fill="#15803d" />
        </Group>
      )}

      {comp.type === 'battery' && (
        <Group>
          <Rect x={mx - 18} y={my - 10} width={36} height={20}
                fill={color} cornerRadius={4} stroke="#1e3a8a" strokeWidth={1.5} />
          <Text x={mx - 14} y={my - 5}
                text={`${comp.params?.voltage || 9}V`}
                fontSize={11} fill="white" fontStyle="bold" />
        </Group>
      )}

      {comp.type === 'mcu' && (
        <Group>
          {/* IC body straddling center */}
          <Rect x={p1.x - 12} y={p1.y - 8} width={p2.x - p1.x + 24} height={16}
                fill={color} cornerRadius={4} stroke="#134e4a" strokeWidth={1.5} />
          <Text x={p1.x} y={p1.y - 4}
                text={comp.label}
                fontSize={8} fill="#ccfbf1" fontStyle="bold"
                width={p2.x - p1.x} align="center" />
          {/* Notch */}
          <Circle x={(p1.x + p2.x) / 2} y={p1.y - 8} radius={4}
                  fill="#0d3d38" />
        </Group>
      )}

      {comp.type === 'ic' && (
        <Group>
          <Rect x={p1.x - 12} y={p1.y - 8} width={p2.x - p1.x + 24} height={16}
                fill={color} cornerRadius={4} stroke="#1f2937" strokeWidth={1.5} />
          <Text x={p1.x} y={p1.y - 4}
                text={comp.label}
                fontSize={8} fill="#e5e7eb" fontStyle="bold"
                width={p2.x - p1.x} align="center" />
          <Circle x={(p1.x + p2.x) / 2} y={p1.y - 8} radius={4} fill="#111827" />
        </Group>
      )}

      {comp.type === 'mosfet' && (
        <Group>
          {/* gate=pin1, drain=pin2, source=pin3 */}
          <Line points={[p2.x, p2.y, mx, my]} stroke="#9ca3af" strokeWidth={2} />
          <Line points={[p3.x, p3.y, mx, (my + p3.y) / 2]} stroke="#9ca3af" strokeWidth={2} />
          <Circle x={mx} y={my} radius={16} fill="#7c3aed" stroke="#4c1d95" strokeWidth={1.5} />
          <Text x={mx - 13} y={my - 6}
                text={(comp.params?.mtype || 'N') + '-FET'}
                fontSize={8} fill="white" fontStyle="bold" />
          <Text x={p1.x + 2} y={p1.y - 10} text="G" fontSize={8} fill="#6d28d9" />
          <Text x={p2.x + 2} y={p2.y - 10} text="D" fontSize={8} fill="#6d28d9" />
          <Text x={p3.x + 2} y={p3.y - 10} text="S" fontSize={8} fill="#6d28d9" />
        </Group>
      )}

      {comp.type === 'potentiometer' && (
        <Group>
          {/* a=pin1, wiper=pin2, b=pin3 */}
          <Line points={[p3.x, p3.y, mx, (my + p3.y) / 2]} stroke="#9ca3af" strokeWidth={2} />
          <Rect x={mx - 14} y={my - 7} width={28} height={14}
                fill="#b45309" cornerRadius={3} stroke="#7c2d12" strokeWidth={1.5} />
          {/* wiper arrow */}
          <Arrow points={[mx, my - 16, mx, my - 1]}
                 stroke="#1f2937" fill="#1f2937"
                 strokeWidth={1.5} pointerLength={5} pointerWidth={5} />
          <Text x={p1.x + 2} y={p1.y - 10} text="A" fontSize={8} fill="#92400e" />
          <Text x={p2.x + 2} y={p2.y - 10} text="W" fontSize={8} fill="#92400e" />
          <Text x={p3.x + 2} y={p3.y - 10} text="B" fontSize={8} fill="#92400e" />
        </Group>
      )}

      {comp.type === 'ldr' && (
        <Group>
          <Rect x={mx - 14} y={my - 7} width={28} height={14}
                fill="#0d9488" cornerRadius={3} stroke="#115e59" strokeWidth={1.5} />
          <Arrow points={[mx - 8, my - 16, mx - 2, my - 8]}
                 stroke="#fbbf24" fill="#fbbf24"
                 strokeWidth={1.2} pointerLength={4} pointerWidth={4} />
          <Arrow points={[mx + 2, my - 16, mx + 8, my - 8]}
                 stroke="#fbbf24" fill="#fbbf24"
                 strokeWidth={1.2} pointerLength={4} pointerWidth={4} />
        </Group>
      )}

      {comp.type === 'switch' && (
        <Group>
          <Circle x={mx - 10} y={my} radius={2.5} fill="#475569" />
          <Circle x={mx + 10} y={my} radius={2.5} fill="#475569" />
          {(comp.params?.closed ?? true)
            ? <Line points={[mx - 10, my, mx + 10, my]} stroke="#16a34a" strokeWidth={2.4} lineCap="round" />
            : <Line points={[mx - 10, my, mx + 8, my - 7]} stroke="#f59e0b" strokeWidth={2.4} lineCap="round" />}
          <Text x={mx - 16} y={my - 15}
                text={(comp.params?.closed ?? true) ? 'ON' : 'OFF'}
                fontSize={8} fill={(comp.params?.closed ?? true) ? '#166534' : '#b45309'} fontStyle="bold" />
        </Group>
      )}

      {comp.type === 'button' && (
        <Group>
          <Circle x={mx} y={my} radius={10}
                  fill={(comp.params?.pressed ?? false) ? '#16a34a' : '#e5e7eb'}
                  stroke="#475569" strokeWidth={1.5} />
          <Rect x={mx - 5} y={my - 13} width={10} height={6}
                fill={(comp.params?.pressed ?? false) ? '#22c55e' : '#94a3b8'}
                cornerRadius={2} stroke="#475569" strokeWidth={1} />
          <Text x={mx - 19} y={my - 21}
                text={(comp.params?.pressed ?? false) ? 'PRESSED' : 'RELEASED'}
                fontSize={7} fill={(comp.params?.pressed ?? false) ? '#166534' : '#64748b'} fontStyle="bold" />
        </Group>
      )}

      {comp.type === 'opamp' && (
        <Group>
          {/* non_inv=pin1, inv=pin2, out=pin3, v_neg=pin4, v_pos=pin5 */}
          {p4 && <Line points={[p4.x, p4.y, mx, my + 10]} stroke="#9ca3af" strokeWidth={1.5} />}
          {p5 && <Line points={[p5.x, p5.y, mx, my - 10]} stroke="#9ca3af" strokeWidth={1.5} />}
          <Line points={[p3.x, p3.y, mx + 16, my]} stroke="#9ca3af" strokeWidth={2} />
          {/* triangle body */}
          <Line points={[mx - 16, my - 14, mx - 16, my + 14, mx + 16, my, mx - 16, my - 14]}
                closed fill="#1d4ed8" stroke="#1e3a8a" strokeWidth={1.5} />
          <Text x={mx - 13} y={my - 11} text="+" fontSize={10} fill="white" fontStyle="bold" />
          <Text x={mx - 13} y={my + 3} text="−" fontSize={10} fill="white" fontStyle="bold" />
          <Text x={p1.x + 2} y={p1.y - 10} text="+in" fontSize={7} fill="#1d4ed8" />
          <Text x={p2.x + 2} y={p2.y - 10} text="−in" fontSize={7} fill="#1d4ed8" />
        </Group>
      )}

      {/* Component ID label (visible on canvas) */}
      {/* Background badge for readability */}
      <Rect x={mx - 22} y={my + 10} width={44} height={14}
            fill="white" stroke="#d1d5db" strokeWidth={1}
            cornerRadius={2} opacity={0.85} />
      <Text x={mx} y={my + 12} width={40} align="center"
            text={comp.label || comp.id} fontSize={9} fill="#111827" fontStyle="bold" />

      {/* Voltage readouts */}
      {simResult && (() => {
        const v1 = nodeV(Object.keys(comp.nodes)[0])
        const v2 = nodeV(Object.keys(comp.nodes)[1])
        return (
          <>
            {v1 !== undefined && (
              <Text x={p1.x + 8} y={p1.y - 10}
                    text={`${v1.toFixed(2)}V`} fontSize={8} fill="#fde68a" />
            )}
            {v2 !== undefined && (
              <Text x={p2.x + 8} y={p2.y - 10}
                    text={`${v2.toFixed(2)}V`} fontSize={8} fill="#fde68a" />
            )}
          </>
        )
      })()}

      {showPowerFlow && flowArrow && (
        <Arrow
          points={[flowArrow.from.x, flowArrow.from.y, flowArrow.to.x, flowArrow.to.y]}
          stroke={glowColor}
          fill={glowColor}
          strokeWidth={1.6}
          opacity={0.6}
          pointerLength={6}
          pointerWidth={5}
          dash={[5, 4]}
          dashOffset={-flowPhase * 2}
        />
      )}

    </Group>
  )
}
