import { useState, useRef } from 'react'
import useStore from '../store'
import { runERC } from '../erc'
import { generateSpice, downloadSpice } from '../spice'
import { qrngLayout, qrngConditionedLayout, lightActivatedSwitchLayout, darkActivatedSwitchLayout } from '../templates'

const API = 'http://localhost:8000'

export default function SimPanel() {
  const [tab, setTab] = useState('sim') // 'sim' | 'history' | 'erc'
  const fileInputRef = useRef(null)
  const [sw, setSw] = useState({ comp_id: 'R1', param: 'resistance', start: '1000', stop: '100000', steps: '9' })
  const [sweepOut, setSweepOut] = useState(null)
  const {
    components, wires, history,
    simResult, simError, simLoading,
    setSimResult, setSimError, setSimLoading,
    buildSimRequest, clearBoard, undoLast, removeHistoryItem,
    exportBoard, loadBoard,
  } = useStore()

  const saveBoard = () => {
    const data = exportBoard()
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url  = URL.createObjectURL(blob)
    const a    = document.createElement('a')
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')
    a.href = url
    a.download = `breadboard-${stamp}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleLoadFile = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const data = JSON.parse(await file.text())
      if (data.format && data.format !== 'breadboard-sim') {
        setSimError('Unrecognized file format.')
      } else {
        loadBoard(data)
      }
    } catch {
      setSimError('Could not read that file — invalid JSON.')
    } finally {
      e.target.value = '' // allow re-loading the same file
    }
  }

  const runSim = async () => {
    if (components.length === 0) {
      setSimError('No components placed. Add some first.')
      return
    }
    setSimLoading(true)
    try {
      const res = await fetch(`${API}/simulate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildSimRequest()),
      })
      if (!res.ok) {
        const err = await res.json()
        setSimError(err.detail || 'Simulation failed')
        return
      }
      setSimResult(await res.json())
    } catch (e) {
      setSimError(`Backend offline — run: uvicorn main:app --reload`)
    }
  }

  const handleQRNG = async () => {
    // Drop the QRNG bias circuit onto the board (visible + editable), then solve.
    loadBoard(qrngLayout())
    setSimLoading(true)
    try {
      const res = await fetch(`${API}/simulate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildSimRequest()),
      })
      if (!res.ok) { setSimError((await res.json()).detail || 'QRNG sim failed'); return }
      setSimResult(await res.json())
    } catch (e) {
      setSimError(`Backend offline — run: uvicorn main:app --reload`)
    }
  }

  const handleTemplateLoad = async (templateFactory) => {
    loadBoard(templateFactory())
    setSimLoading(true)
    try {
      const res = await fetch(`${API}/simulate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildSimRequest()),
      })
      if (!res.ok) {
        const err = await res.json()
        setSimError(err.detail || 'Template simulation failed')
        return
      }
      setSimResult(await res.json())
    } catch {
      setSimError(`Backend offline — run: uvicorn main:app --reload`)
    }
  }

  const handleEvolvedLoad = async (name = 'qrng') => {
    try {
      const res = await fetch(`${API}/templates/evolved/${name}`)
      if (!res.ok) {
        setSimError(res.status === 404
          ? 'No evolved design yet — run: python autoloop/design_lab.py --task ' + name
          : 'Evolved template load failed')
        return
      }
      loadBoard(await res.json())
      const sr = await fetch(`${API}/simulate`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildSimRequest()),
      })
      if (sr.ok) setSimResult(await sr.json())
    } catch {
      setSimError('Backend offline — run: uvicorn main:app --reload')
    }
  }

  const runMonteCarlo = async () => {
    setSimError(null)
    setSweepOut(null)
    try {
      const res = await fetch(`${API}/sweep`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...buildSimRequest(),
          mode: 'tolerance',
          tolerance: 0.05,
          n: 40,
          seed: 1,
          probe_nodes: ['ADC0', 'ZNOISE', 'LE5', 'LE8'],
        }),
      })
      const data = await res.json()
      if (!res.ok) { setSimError(data.detail || 'Monte Carlo failed'); return }
      setSweepOut({ mode: 'tolerance', converged: data.converged, n: data.n, summary: data.summary })
    } catch {
      setSimError(`Backend offline — run: uvicorn main:app --reload`)
    }
  }

  const runSweep = async () => {
    setSimError(null)
    setSweepOut(null)
    try {
      const res = await fetch(`${API}/sweep`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...buildSimRequest(), mode: 'param',
          comp_id: sw.comp_id, param: sw.param,
          start: +sw.start, stop: +sw.stop, steps: +sw.steps }),
      })
      if (!res.ok) { setSimError((await res.json()).detail || 'sweep failed'); return }
      setSweepOut(await res.json())
    } catch {
      setSimError('Backend offline — run: uvicorn main:app --reload')
    }
  }

  return (
    <div style={{
      width: 250, background: '#f9fafb', color: '#111827',
      display: 'flex', flexDirection: 'column',
      borderLeft: '1px solid #e5e7eb', fontSize: 12,
    }}>
      {/* Tab bar */}
      <div style={{ display: 'flex', borderBottom: '1px solid #e5e7eb', flexShrink: 0 }}>
        {[
          { id: 'sim',     label: 'Sim' },
          { id: 'erc',     label: 'ERC' },
          { id: 'history', label: `Log (${history.length})` },
        ].map(t => (
          <button key={t.id} onClick={() => setTab(t.id)} style={{
            flex: 1, padding: '9px 0', border: 'none', cursor: 'pointer',
            fontWeight: 600, fontSize: 12,
            background: tab === t.id ? '#fff' : '#f3f4f6',
            color: tab === t.id ? '#1d4ed8' : '#6b7280',
            borderBottom: tab === t.id ? '2px solid #1d4ed8' : '2px solid transparent',
          }}>
            {t.label}
          </button>
        ))}
      </div>

      {/* ── SIM TAB ── */}
      {tab === 'sim' && (
        <div style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
          <div style={{ padding: 10, borderBottom: '1px solid #e5e7eb' }}>
            <button onClick={runSim} disabled={simLoading} style={btnStyle('#1d4ed8')}>
              {simLoading ? '⟳ Solving…' : '▶ Run Simulation'}
            </button>
            <button onClick={handleQRNG} style={btnStyle('#6d28d9', 6)}>
              ⚡ Load QRNG Circuit
            </button>
            <button onClick={() => handleTemplateLoad(qrngConditionedLayout)} style={btnStyle('#7c3aed', 6)}>
              🧪 Load QRNG (Conditioned)
            </button>
            <button onClick={() => handleEvolvedLoad('qrng')} style={btnStyle('#4c1d95', 6)}>
              🤖 Load Evolved QRNG
            </button>
            <button onClick={() => handleEvolvedLoad('amp')} style={btnStyle('#6d28d9', 6)}>
              🔊 Load Evolved QRNG Amp
            </button>
            <button onClick={() => handleEvolvedLoad('light')} style={btnStyle('#5b21b6', 6)}>
              💡 Load Evolved Light Switch
            </button>
            <button onClick={() => handleTemplateLoad(lightActivatedSwitchLayout)} style={btnStyle('#2563eb', 6)}>
              📘 Load Book 1 Light Switch
            </button>
            <button onClick={() => handleTemplateLoad(darkActivatedSwitchLayout)} style={btnStyle('#1d4ed8', 6)}>
              🌙 Load Book 1 Dark Switch
            </button>
            <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
              <button onClick={saveBoard} style={{ ...btnStyle('#0f766e'), flex: 1 }}>
                💾 Save
              </button>
              <button onClick={() => fileInputRef.current?.click()}
                      style={{ ...btnStyle('#0369a1'), flex: 1 }}>
                📂 Load
              </button>
            </div>
            <input ref={fileInputRef} type="file" accept="application/json,.json"
                   onChange={handleLoadFile} style={{ display: 'none' }} />
            <button onClick={() => {
              const txt = generateSpice(components, wires, simResult)
              downloadSpice(txt)
            }} style={btnStyle('#059669', 6)}>
              ⬇ Export SPICE (.cir)
            </button>
            <button onClick={clearBoard} style={btnStyle('#dc2626', 6)}>
              ✕ Clear Board
            </button>
          </div>

          <div style={{ padding: '6px 10px', color: '#6b7280', fontSize: 11,
                        borderBottom: '1px solid #e5e7eb' }}>
            {components.length} components · {wires.length} wires
          </div>

          {/* ── SWEEP ── */}
          <div style={{ padding: '6px 10px', borderBottom: '1px solid #e5e7eb' }}>
            <div style={{ fontSize: 11, fontWeight: 600, marginBottom: 4 }}>📐 Param sweep</div>
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
              {[['comp_id', 44], ['param', 60], ['start', 48], ['stop', 56], ['steps', 30]].map(([k, w]) => (
                <input key={k} value={sw[k]} title={k}
                  onChange={e => setSw(s => ({ ...s, [k]: e.target.value }))}
                  style={{ width: w, fontSize: 11, padding: '2px 4px',
                           border: '1px solid #d1d5db', borderRadius: 3 }} />
              ))}
              <button onClick={runSweep} style={{ ...btnStyle('#b45309', 0), padding: '2px 8px' }}>Go</button>
              <button onClick={runMonteCarlo} style={{ ...btnStyle('#7c3aed', 0), padding: '2px 8px' }}>🎲 ±5% MC</button>
            </div>
            {sweepOut?.mode === 'tolerance' && (
              <div style={{ marginTop: 6, fontSize: 10 }}>
                <div style={{ borderTop: '1px solid #eee', padding: '2px 0', fontWeight: 600 }}>
                  {sweepOut.converged}/{sweepOut.n} MC draws converged
                </div>
                {Object.entries(sweepOut.summary || {}).map(([n, s]) => (
                  <div key={n} style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #eee', padding: '2px 0' }}>
                    <span>{n}</span>
                    <span>{s.mean.toFixed(4)}V ±{s.std.toFixed(4)} [{s.min.toFixed(3)}…{s.max.toFixed(3)}]</span>
                  </div>
                ))}
              </div>
            )}
            {sweepOut?.results && (
              <div style={{ marginTop: 6, maxHeight: 160, overflowY: 'auto', fontSize: 10 }}>
                {sweepOut.results.map((x, i) => (
                  <div key={i} style={{ display: 'flex', justifyContent: 'space-between',
                                        borderTop: '1px solid #eee', padding: '2px 0' }}>
                    <span>{x.value.toExponential(2)}</span>
                    {x.ok
                      ? <span>{Object.entries(x.node_voltages || {}).slice(0, 3)
                            .map(([n, v]) => `${n}:${typeof v === 'number' ? v.toFixed(3) : v}V`).join(' ')}</span>
                      : <span style={{ color: '#b91c1c' }}>✗ {x.error?.slice(0, 24)}</span>}
                  </div>
                ))}
              </div>
            )}
          </div>

          {simError && (
            <div style={{ margin: 10, padding: 8, background: '#fef2f2',
                          border: '1px solid #fecaca', borderRadius: 4,
                          color: '#991b1b', fontSize: 11 }}>
              {simError}
            </div>
          )}

          {simResult ? (
            <div style={{ flex: 1, overflowY: 'auto', padding: 10 }}>
              {simResult.converged === false ? (
                <div style={{ fontWeight: 600, color: '#b45309', marginBottom: 8 }}>
                  ⚠ Did not fully converge — results are approximate
                </div>
              ) : (
                <div style={{ fontWeight: 600, color: '#15803d', marginBottom: 8 }}>
                  ✓ Converged
                </div>
              )}

              {Object.keys(simResult.led_states || {}).length > 0 && (
                <Section title="LED States">
                  {Object.entries(simResult.led_states).map(([id, s]) => (
                    <Row key={id}
                      label={id}
                      value={s.on ? `ON (${s.vd.toFixed(2)}V)` : `OFF (${s.vd.toFixed(2)}V)`}
                      color={s.on ? '#15803d' : '#9ca3af'}
                      dot={s.color}
                    />
                  ))}
                </Section>
              )}

              <Section title="Node Voltages">
                {Object.entries(simResult.node_voltages)
                  .filter(([n]) => n !== '0')
                  .sort(([a], [b]) => a.localeCompare(b))
                  .map(([node, v]) => (
                    <Row key={node} label={node} value={`${v.toFixed(4)} V`} />
                  ))}
              </Section>

              {Object.keys(simResult.branch_currents || {}).length > 0 && (
                <Section title="Branch Currents">
                  {Object.entries(simResult.branch_currents).map(([id, i]) => (
                    <Row key={id} label={id} value={`${(i * 1000).toFixed(3)} mA`} />
                  ))}
                </Section>
              )}
            </div>
          ) : !simError && (
            <div style={{ padding: 14, color: '#6b7280', fontSize: 11, lineHeight: 1.7 }}>
              <strong style={{ color: '#374151' }}>How to use:</strong><br />
              1. Pick a component from the palette<br />
              2. Click a board hole to place it<br />
              3. Click two holes to draw a wire<br />
              4. Press <kbd style={kbdStyle}>Esc</kbd> to cancel placement<br />
              5. Hit <strong>Run Simulation</strong><br />
              <br />
              <span style={{ color: '#6d28d9' }}>⚡ QRNG Simulate</span> runs the<br />
              Zener avalanche QRNG circuit directly.
            </div>
          )}
        </div>
      )}

      {/* ── ERC TAB ── */}
      {tab === 'erc' && (
        <ERCTab components={components} wires={wires} simResult={simResult} />
      )}

      {/* ── HISTORY TAB ── */}
      {tab === 'history' && (
        <div style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
          <div style={{ padding: '8px 10px', borderBottom: '1px solid #e5e7eb',
                        display: 'flex', gap: 6 }}>
            <button onClick={undoLast} disabled={!history.length}
                    style={btnStyle('#374151')}>
              ↩ Undo Last
            </button>
          </div>

          {history.length === 0 ? (
            <div style={{ padding: 14, color: '#9ca3af', fontSize: 11 }}>
              No actions yet. Place components or draw wires to see history.
            </div>
          ) : (
            <div style={{ flex: 1, overflowY: 'auto' }}>
              {/* Most recent first */}
              {[...history].reverse().map((item, i) => (
                <HistoryItem key={item.id} item={item} onRemove={() => removeHistoryItem(item.id)} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// ── ERC severity colours ────────────────────────────────────────────────────
const SEV_COLOR = { error: '#991b1b', warning: '#92400e', info: '#1e40af' }
const SEV_BG    = { error: '#fef2f2', warning: '#fffbeb', info: '#eff6ff' }
const SEV_BORDER= { error: '#fecaca', warning: '#fde68a', info: '#bfdbfe' }

function ERCTab({ components, wires, simResult }) {
  const violations = runERC(components, wires)
  const errors   = violations.filter(v => v.severity === 'error').length
  const warnings = violations.filter(v => v.severity === 'warning').length

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
      <div style={{ padding: '8px 10px', borderBottom: '1px solid #e5e7eb',
                    display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
        <span style={{ fontWeight: 600, fontSize: 12, color: '#374151' }}>
          ERC Results
        </span>
        {violations.length === 0
          ? <span style={{ color: '#15803d', fontSize: 11, fontWeight: 600 }}>✓ No violations</span>
          : <>
              {errors > 0   && <span style={{ background:'#fef2f2', color:'#991b1b', border:'1px solid #fecaca', borderRadius:3, padding:'1px 5px', fontSize:10, fontWeight:600 }}>{errors} error{errors>1?'s':''}</span>}
              {warnings > 0 && <span style={{ background:'#fffbeb', color:'#92400e', border:'1px solid #fde68a', borderRadius:3, padding:'1px 5px', fontSize:10, fontWeight:600 }}>{warnings} warn</span>}
            </>
        }
      </div>

      {violations.length === 0 ? (
        <div style={{ padding: 14, color: '#6b7280', fontSize: 11, lineHeight: 1.7 }}>
          <strong style={{ color: '#15803d' }}>All checks passed.</strong><br />
          Pin connections look compatible — no conflicts, undriven inputs, or missing ground/power detected.
        </div>
      ) : (
        <div style={{ flex: 1, overflowY: 'auto', padding: '6px 8px' }}>
          {violations.map((v, i) => (
            <div key={i} style={{
              marginBottom: 6, padding: '6px 8px', borderRadius: 4,
              background: SEV_BG[v.severity] || '#f9fafb',
              border: `1px solid ${SEV_BORDER[v.severity] || '#e5e7eb'}`,
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginBottom: 2 }}>
                <span style={{
                  fontSize: 9, fontWeight: 700, textTransform: 'uppercase',
                  color: SEV_COLOR[v.severity] || '#374151',
                  letterSpacing: '0.06em',
                }}>
                  {v.severity}
                </span>
                <span style={{ fontSize: 9, color: '#9ca3af' }}>{v.type}</span>
              </div>
              <div style={{ fontSize: 11, color: '#374151', lineHeight: 1.5 }}>
                {v.detail}
              </div>
              {v.node && (
                <div style={{ fontSize: 10, color: '#6b7280', marginTop: 2 }}>
                  Node: <code style={{ fontSize: 10 }}>{v.node}</code>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function HistoryItem({ item, onRemove }) {
  const isWire = item.type === 'wire'
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 6,
      padding: '6px 10px', borderBottom: '1px solid #f3f4f6',
    }}>
      {/* Color swatch for wires */}
      <div style={{
        width: 10, height: 10, borderRadius: 2, flexShrink: 0,
        background: isWire ? (item.color || '#16a34a') : '#6b7280',
      }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 11, fontWeight: 600, color: '#111827',
                      whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {item.label}
        </div>
        <div style={{ fontSize: 10, color: '#9ca3af' }}>
          {isWire ? 'wire' : 'component'}
        </div>
      </div>
      <button onClick={onRemove} style={{
        border: 'none', background: 'none', cursor: 'pointer',
        color: '#dc2626', fontSize: 14, padding: '0 2px', lineHeight: 1,
        flexShrink: 0,
      }} title="Remove">✕</button>
    </div>
  )
}

function Section({ title, children }) {
  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ color: '#1d4ed8', fontWeight: 600, marginBottom: 4,
                    fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
        {title}
      </div>
      {children}
    </div>
  )
}

function Row({ label, value, color, dot }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between',
                  padding: '3px 0', borderBottom: '1px solid #f3f4f6' }}>
      <span style={{ color: '#6b7280', display: 'flex', alignItems: 'center', gap: 4 }}>
        {dot && <span style={{
          display: 'inline-block', width: 8, height: 8, borderRadius: 4,
          background: dot === 'infrared' ? '#450a0a' : dot,
          border: '1px solid #d1d5db',
        }} />}
        {label}
      </span>
      <span style={{ color: color || '#111827', fontFamily: 'monospace', fontSize: 11 }}>
        {value}
      </span>
    </div>
  )
}

function btnStyle(bg, mt = 0) {
  return {
    display: 'block', width: '100%', padding: '7px 0',
    background: bg, color: 'white', border: 'none',
    borderRadius: 4, cursor: 'pointer', fontWeight: 600, fontSize: 12,
    marginTop: mt, opacity: 1,
  }
}

const kbdStyle = {
  background: '#f3f4f6', border: '1px solid #d1d5db',
  borderRadius: 3, padding: '1px 4px', fontSize: 10,
}
