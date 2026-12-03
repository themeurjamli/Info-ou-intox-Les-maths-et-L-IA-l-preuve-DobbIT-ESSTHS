import { useEffect, useMemo, useState } from 'react'
import type { AnalysisResult, ClaimResult, GEdge, GNode, SpaceId } from '../lib/types'
import { NODE_STYLE, VERDICT, num, pct } from '../lib/theme'
import { ClaimQuote, ClaimTabs, Honesty, Panel, SpaceHeader, VerdictPill } from '../components/ui'

const W = 1000, H = 700, CX = 500, CY = 350, TILT = 0.56
const RING: Record<number, { r: number; speed: number; offset: number }> = {
  1: { r: 205, speed: 0.045, offset: 0.2 },
  2: { r: 292, speed: -0.028, offset: 0.9 },
  3: { r: 352, speed: 0.018, offset: 2.1 },
}

const REL_COLOR: Record<string, string> = {
  confirme: '#29C5E8', contredit: '#FF5D7A', nuance: '#8B78F5', renforce: '#7FDBFF', fragilise: '#FF8FA3',
  'caractérise': '#8C97B5', manque: '#5A6585', reprend: '#E6B85C', cite: '#E6B85C', relaie: '#B89A5A',
}

function useClock(paused: boolean) {
  const [t, setT] = useState(0)
  useEffect(() => {
    if (paused) return
    let raf = 0
    let last = performance.now()
    const loop = (now: number) => {
      setT(x => x + Math.min(0.05, (now - last) / 1000))
      last = now
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [paused])
  return t
}

interface Placed { node: GNode; x: number; y: number; depth: number; angle: number; i: number }

export function Galaxy({ state, claim, onSelectClaim, calm, go }: {
  state: AnalysisResult
  claim: ClaimResult
  onSelectClaim: (id: string) => void
  calm: boolean
  go: (s: SpaceId) => void
}) {
  const [hover, setHover] = useState<string | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const t = useClock(calm || hover !== null)
  const { nodes, edges } = claim.graph
  const D = claim.vector.disagreement

  useEffect(() => { setSelected(null) }, [claim.id, state.version])

  // Ordonnancement : les nœuds d'un même groupe de dépendance sont voisins sur leur orbite
  const layout = useMemo(() => {
    const byRing = new Map<number, GNode[]>()
    nodes.filter(n => n.ring > 0).forEach(n => {
      const list = byRing.get(n.ring) ?? []
      list.push(n)
      byRing.set(n.ring, list)
    })
    byRing.forEach(list => list.sort((a, b) => (a.group ?? a.id).localeCompare(b.group ?? b.id)))
    return byRing
  }, [nodes])

  const placed = useMemo(() => {
    const out = new Map<string, Placed>()
    let i = 0
    layout.forEach((list, ring) => {
      const cfg = RING[ring] ?? RING[3]
      list.forEach((node, k) => {
        const angle = (k / list.length) * Math.PI * 2 + cfg.offset + t * cfg.speed
        const x = CX + Math.cos(angle) * cfg.r
        const y = CY + Math.sin(angle) * cfg.r * TILT
        out.set(node.id, { node, x, y, depth: (Math.sin(angle) + 1) / 2, angle, i: i++ })
      })
    })
    return out
  }, [layout, t])

  const pos = (id: string) => id === 'claim' ? { x: CX, y: CY } : placed.get(id) ?? { x: CX, y: CY }
  const focus = hover ?? selected
  const connected = useMemo(() => {
    if (!focus) return null
    const s = new Set<string>([focus])
    edges.forEach(e => { if (e.source === focus) s.add(e.target); if (e.target === focus) s.add(e.source) })
    return s
  }, [focus, edges])

  // Orbites communes des groupes dépendants (≥ 2 nœuds sur l'anneau 1)
  const sharedOrbits = useMemo(() => {
    const groups = new Map<string, Placed[]>()
    placed.forEach(p => {
      if (p.node.ring !== 1 || !p.node.group) return
      const g = groups.get(p.node.group) ?? []
      g.push(p)
      groups.set(p.node.group, g)
    })
    const arcs: { key: string; d: string }[] = []
    groups.forEach((list, key) => {
      if (list.length < 2) return
      const angles = list.map(p => p.angle).sort((a, b) => a - b)
      const a0 = angles[0] - 0.16, a1 = angles[angles.length - 1] + 0.16
      const r = RING[1].r
      let d = ''
      for (let k = 0; k <= 24; k++) {
        const a = a0 + ((a1 - a0) * k) / 24
        d += `${k ? 'L' : 'M'}${(CX + Math.cos(a) * r).toFixed(1)},${(CY + Math.sin(a) * r * TILT).toFixed(1)}`
      }
      arcs.push({ key, d })
    })
    return arcs
  }, [placed])

  const sortedNodes = [...placed.values()].sort((a, b) => a.depth - b.depth)
  const wobble = calm ? 0 : D * 7
  const wx = Math.sin(t * 3.1) * wobble, wy = Math.cos(t * 2.3) * wobble * 0.7
  const sel = selected ? nodes.find(n => n.id === selected) ?? null : null
  const v = VERDICT[claim.verdict.code]

  return (
    <div>
      <SpaceHeader n="03" kicker="Evidence Galaxy · univers des preuves" title={<>L’univers de <em style={{ color: v.color }}>l’affirmation</em></>}>
        <Honesty state={state} />
      </SpaceHeader>
      <ClaimTabs state={state} claimId={claim.id} onSelect={onSelectClaim} />

      <div className="grid xl:grid-cols-[1fr_380px] gap-6">
        {/* ------------------------------------------------------------ GALAXIE */}
        <section className="glass corners relative overflow-hidden rise" aria-label="Galaxie des preuves">
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto block select-none" role="img"
            aria-label={`Galaxie de ${nodes.length - 1} éléments autour de l'affirmation`}
            onClick={() => setSelected(null)}>
            <defs>
              <radialGradient id="core" cx="50%" cy="50%" r="50%">
                <stop offset="0" stopColor="#ffffff" />
                <stop offset=".35" stopColor={v.color} stopOpacity=".95" />
                <stop offset=".7" stopColor={v.color} stopOpacity=".25" />
                <stop offset="1" stopColor={v.color} stopOpacity="0" />
              </radialGradient>
              <radialGradient id="nebula" cx="50%" cy="50%" r="50%">
                <stop offset="0" stopColor="#8B78F5" stopOpacity=".22" />
                <stop offset=".5" stopColor="#29C5E8" stopOpacity=".06" />
                <stop offset="1" stopColor="#080D1B" stopOpacity="0" />
              </radialGradient>
              {Object.entries(NODE_STYLE).map(([k, s]) => (
                <radialGradient key={k} id={`n-${k}`} cx="35%" cy="30%">
                  <stop offset="0" stopColor="#ffffff" />
                  <stop offset=".45" stopColor={s.color} />
                  <stop offset="1" stopColor="#05070f" />
                </radialGradient>
              ))}
            </defs>

            <ellipse cx={CX} cy={CY} rx="430" ry="300" fill="url(#nebula)" />
            {/* orbites */}
            {[1, 2, 3].map(r => (
              <ellipse key={r} cx={CX} cy={CY} rx={RING[r].r} ry={RING[r].r * TILT} fill="none"
                stroke={r === 1 ? '#29C5E8' : r === 2 ? '#8B78F5' : '#5A6585'} strokeOpacity={r === 3 ? .18 : .22}
                strokeDasharray={r === 3 ? '2 7' : r === 2 ? '1 5' : undefined} />
            ))}
            {sharedOrbits.map(a => (
              <path key={a.key} d={a.d} fill="none" stroke="#E6B85C" strokeWidth="9" strokeOpacity=".16" strokeLinecap="round">
                <title>Orbite commune : ces éléments partagent une même origine (dépendance)</title>
              </path>
            ))}

            {/* perturbation : ondes de choc proportionnelles au désaccord */}
            {!calm && D > 0.15 && [0, 1].map(i => (
              <circle key={i} cx={CX} cy={CY} r="40" fill="none" stroke="#FF5D7A" strokeWidth="1.2"
                style={{ animation: `shock ${4.5 - D * 2}s ${i * 1.8}s ease-out infinite` }} />
            ))}

            {/* liens */}
            {edges.map((e, i) => <EdgeLine key={i} e={e} a={pos(e.source)} b={pos(e.target)} dim={!!connected && !(connected.has(e.source) && connected.has(e.target))} calm={calm} />)}

            {/* étoile centrale */}
            <g transform={`translate(${CX + wx} ${CY + wy})`} onClick={ev => { ev.stopPropagation(); setSelected('claim') }} className="cursor-pointer">
              <circle r="78" fill="url(#core)" opacity=".55" style={{ animation: calm ? 'none' : 'pulse-glow 4s ease-in-out infinite' }} />
              <circle r="30" fill="url(#core)" />
              <circle r="44" fill="none" stroke={v.color} strokeOpacity=".5" strokeDasharray="2 5" className={calm ? '' : 'spin-slow'} />
              <text y="66" textAnchor="middle" fill="#E8EDF7" fontSize="13" fontWeight="600">AFFIRMATION</text>
              <text y="84" textAnchor="middle" fill={v.color} fontSize="11" className="mono">{v.short.toUpperCase()} · C {pct(claim.vector.confidence)}</text>
            </g>

            {/* nœuds (triés par profondeur pour l'illusion 3D) */}
            {sortedNodes.map(p => (
              <NodeGlyph key={p.node.id} p={p} edges={edges}
                active={focus === p.node.id} dim={!!connected && !connected.has(p.node.id)}
                onHover={setHover} onSelect={id => setSelected(id)} />
            ))}
          </svg>

          {/* légende */}
          <div className="absolute left-4 bottom-4 glass !rounded-xl px-3 py-2.5 text-[11px] grid grid-cols-2 gap-x-4 gap-y-1 max-w-[360px]">
            {(['ref-support', 'ref-contradict', 'ref-nuance', 'source', 'cue', 'gap'] as const).map(k => (
              <span key={k} className="flex items-center gap-1.5 text-muted">
                <span className="w-2.5 h-2.5 rounded-full" style={{ background: k === 'gap' ? 'transparent' : NODE_STYLE[k].color, border: k === 'gap' ? '1px dashed #8C97B5' : 'none' }} />
                {NODE_STYLE[k].name}
              </span>
            ))}
            <span className="flex items-center gap-1.5 text-muted"><span className="w-4 border-t border-ink/70" /> Relation documentée</span>
            <span className="flex items-center gap-1.5 text-muted"><span className="w-4 border-t border-dashed border-ink/70" /> Relation incertaine</span>
            <span className="flex items-center gap-1.5 text-muted col-span-2"><span className="w-4 h-1.5 rounded bg-gold/40" /> Orbite commune = dépendance potentielle</span>
          </div>
          <div className="absolute right-4 top-4 text-right">
            <div className="hud-label">Perturbation</div>
            <div className="mono text-sm" style={{ color: D > 0.15 ? '#FF5D7A' : '#4FE3A6' }}>D = {num(D)}</div>
          </div>
        </section>

        {/* ------------------------------------------------------------ PANNEAU */}
        <aside className="space-y-5">
          {sel && sel.id !== 'claim' ? (
            <NodeDetail node={sel} claim={claim} onClose={() => setSelected(null)} />
          ) : (
            <Panel>
              <ClaimQuote claim={claim} />
              <div className="mt-5"><VerdictPill code={claim.verdict.code} big /></div>
              <p className="text-sm mt-4 text-ink/85">{claim.verdict.summary}</p>
              <div className="grid grid-cols-3 gap-3 mt-5">
                <Mini k="C" label="Confiance" v={claim.vector.confidence} c="#29C5E8" />
                <Mini k="U" label="Incertitude" v={claim.vector.uncertainty} c="#8B78F5" />
                <Mini k="Q" label="Qualité" v={claim.vector.quality} c="#4FE3A6" />
                <Mini k="I" label="Indépendance" v={claim.vector.independence} c="#E6B85C" />
                <Mini k="D" label="Désaccord" v={claim.vector.disagreement} c="#FF5D7A" />
                <div className="rounded-xl bg-white/[.03] p-2.5 text-center">
                  <div className="mono text-[10px] text-muted">T</div>
                  <div className="text-sm mt-0.5">v{claim.vector.time}</div>
                  <div className="text-[10px] text-muted">{claim.vector.phase}</div>
                </div>
              </div>
              <p className="text-xs text-muted mt-4">Cliquez sur un corps céleste pour comprendre son origine, son rôle et son poids dans le calcul.</p>
              <div className="flex gap-2 mt-4">
                <button className="btn btn-ghost !py-2 text-sm flex-1" onClick={() => go('math')}>Mathematics Core</button>
                <button className="btn btn-ghost !py-2 text-sm flex-1" onClick={() => go('time')}>Tester une preuve</button>
              </div>
            </Panel>
          )}
          <Panel title="Robustesse de la conclusion" sub="Que se passerait-il avec une preuve de plus ?">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl p-3 bg-cyan/5 border border-cyan/20">
                <div className="text-[11px] text-muted">+1 preuve favorable indépendante</div>
                <div className="mono text-cyan mt-1">C → {pct(claim.sensitivity.ifSupport)}</div>
                <div className="text-xs mt-1">{claim.sensitivity.verdictIfSupport}</div>
              </div>
              <div className="rounded-xl p-3 bg-danger/5 border border-danger/20">
                <div className="text-[11px] text-muted">+1 preuve contradictoire</div>
                <div className="mono text-danger mt-1">C → {pct(claim.sensitivity.ifContradict)}</div>
                <div className="text-xs mt-1">{claim.sensitivity.verdictIfContradict}</div>
              </div>
            </div>
            <p className="text-xs mt-3" style={{ color: claim.sensitivity.stable ? '#4FE3A6' : '#E6B85C' }}>
              {claim.sensitivity.stable ? '◉ Conclusion stable : une seule preuve ne suffit pas à la renverser.' : '◐ Conclusion fragile : une seule nouvelle preuve peut la faire basculer.'}
            </p>
          </Panel>
        </aside>
      </div>

      <Confront claim={claim} onPick={setSelected} />
    </div>
  )
}

// ---------------------------------------------------------------------------
function EdgeLine({ e, a, b, dim, calm }: { e: GEdge; a: { x: number; y: number }; b: { x: number; y: number }; dim: boolean; calm: boolean }) {
  const color = REL_COLOR[e.relation] ?? '#8C97B5'
  const strong = e.relation === 'confirme' || e.relation === 'contredit' || e.relation === 'reprend'
  // légère courbure gravitationnelle
  const mx = (a.x + b.x) / 2 + (b.y - a.y) * 0.08
  const my = (a.y + b.y) / 2 - (b.x - a.x) * 0.08
  return (
    <path d={`M${a.x},${a.y} Q${mx},${my} ${b.x},${b.y}`} fill="none" stroke={color}
      strokeWidth={strong ? 1.6 : 0.9} strokeOpacity={dim ? 0.06 : strong ? 0.75 : 0.35}
      strokeDasharray={e.certain ? undefined : '4 6'}
      className={!calm && strong && !e.certain ? 'flow' : ''}
      style={{ transition: 'stroke-opacity .3s' }} />
  )
}

function sparkle(r: number) {
  const s = r * 0.32
  return `M0,${-r} Q${s},${-s} ${r},0 Q${s},${s} 0,${r} Q${-s},${s} ${-r},0 Q${-s},${-s} 0,${-r}Z`
}

function NodeGlyph({ p, edges, active, dim, onHover, onSelect }: {
  p: Placed; edges: GEdge[]; active: boolean; dim: boolean
  onHover: (id: string | null) => void; onSelect: (id: string) => void
}) {
  const { node, x, y, depth } = p
  const scale = 0.78 + depth * 0.32
  const style = NODE_STYLE[node.type]
  const rel = edges.find(e => e.source === node.id && e.target === 'claim')?.relation
  const cueColor = rel === 'renforce' ? '#7FDBFF' : rel === 'fragilise' ? '#FF8FA3' : '#C9D4F0'
  const showLabel = active || node.ring === 1
  const label = node.label.length > 34 ? node.label.slice(0, 33) + '…' : node.label

  return (
    <g transform={`translate(${x} ${y})`} opacity={dim ? 0.18 : 0.55 + depth * 0.45}
      className="cursor-pointer" style={{ transition: 'opacity .3s' }}
      onMouseEnter={() => onHover(node.id)} onMouseLeave={() => onHover(null)}
      onClick={ev => { ev.stopPropagation(); onSelect(node.id) }}
      tabIndex={0} role="button" aria-label={`${style.name} : ${node.label}`}
      onKeyDown={ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); onSelect(node.id) } }}
      onFocus={() => onHover(node.id)} onBlur={() => onHover(null)}>
      <g transform={`scale(${scale})`} style={{ animation: `pop .6s ${p.i * 70}ms cubic-bezier(.2,.9,.3,1.4) both` }}>
        {active && <circle r="26" fill="none" stroke={node.type === 'cue' ? cueColor : style.color} strokeOpacity=".7" />}
        {node.type === 'cue' && (
          <path d={sparkle(9)} fill={cueColor} style={{ filter: `drop-shadow(0 0 6px ${cueColor})` }} />
        )}
        {node.type === 'gap' && (
          <>
            <circle r="11" fill="#080D1B" stroke="#8C97B5" strokeDasharray="3 3" />
            <text y="4" textAnchor="middle" fontSize="11" fill="#8C97B5">?</text>
          </>
        )}
        {(node.type === 'source' || node.type === 'repost') && (
          <>
            <circle r={node.type === 'source' ? 13 : 9} fill={`url(#n-${node.type})`} style={{ filter: `drop-shadow(0 0 10px ${style.color})` }} />
            {node.type === 'source' && <ellipse rx="21" ry="5" fill="none" stroke="#E6B85C" strokeOpacity=".8" transform="rotate(-20)" />}
          </>
        )}
        {node.type.startsWith('ref-') && (
          <circle r="16" fill={`url(#n-${node.type})`} style={{ filter: `drop-shadow(0 0 14px ${style.color})` }} />
        )}
        {node.type.startsWith('hyp-') && (
          <>
            <circle r="13" fill={`url(#n-${node.type})`} style={{ filter: `drop-shadow(0 0 10px ${style.color})` }} />
            <circle r="19" fill="none" stroke={style.color} strokeDasharray="2 4" className="spin-slow" />
          </>
        )}
        {!node.independent && node.type !== 'gap' && (
          <circle r="4" cx="12" cy="-12" fill="#E6B85C"><title>Dépendant d'une autre source</title></circle>
        )}
      </g>
      {showLabel && (
        <text y={node.type === 'cue' ? 22 : 32} textAnchor="middle" fontSize="11.5"
          fill={active ? '#fff' : '#C9D4F0'} style={{ paintOrder: 'stroke', stroke: '#080D1B', strokeWidth: 4 }}>
          {label}
        </text>
      )}
    </g>
  )
}

function NodeDetail({ node, claim, onClose }: { node: GNode; claim: ClaimResult; onClose: () => void }) {
  const style = NODE_STYLE[node.type]
  const step = claim.bayes.steps.find(s => s.nodeId === node.id)
  const links = claim.graph.edges.filter(e => e.source === node.id || e.target === node.id)
  const name = (id: string) => id === 'claim' ? 'l’affirmation' : claim.graph.nodes.find(n => n.id === id)?.label ?? id
  return (
    <Panel right={<button onClick={onClose} className="text-muted hover:text-ink" aria-label="Fermer">✕</button>}
      title={<span style={{ color: style.color }}>{style.name}</span>} sub={node.role}>
      <p className="font-medium">{node.label}</p>
      <p className="text-sm text-ink/80 mt-2 leading-relaxed">{node.detail}</p>
      <div className="flex flex-wrap gap-2 mt-4">
        <span className="chip">{node.independent ? 'Indépendant' : 'Dépendant'}</span>
        {node.hypothetical && <span className="chip text-gold border-gold/40">Simulé</span>}
        {node.group && <span className="chip mono text-[10px]">{node.group}</span>}
      </div>
      {step && (
        <div className="mt-5 rounded-xl bg-white/[.03] p-4">
          <div className="hud-label mb-2">Contribution bayésienne</div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div><div className="mono text-lg">{num(step.lr)}</div><div className="text-[10px] text-muted">LR brut</div></div>
            <div><div className="mono text-lg" style={{ color: step.effectiveLr >= 1 ? '#29C5E8' : '#FF5D7A' }}>{num(step.effectiveLr)}</div><div className="text-[10px] text-muted">LR effectif</div></div>
            <div><div className="mono text-lg">{pct(step.posterior)}</div><div className="text-[10px] text-muted">après étape</div></div>
          </div>
          {step.lr !== step.effectiveLr && <p className="text-[11px] text-gold mt-2">LR corrigé : cet élément partage son origine avec d’autres : le groupe ne compte qu’une fois (LR_rep^(1/n)).</p>}
        </div>
      )}
      {!step && node.type === 'gap' && <p className="text-xs text-muted mt-4">Une lacune n’entre pas dans le calcul : elle signale ce qui manque pour conclure.</p>}
      <div className="mt-5">
        <div className="hud-label mb-2">Relations</div>
        <ul className="space-y-1.5 text-sm">
          {links.map((e, i) => (
            <li key={i} className="flex gap-2">
              <span className="mono text-[11px] mt-0.5" style={{ color: REL_COLOR[e.relation] }}>{e.relation}</span>
              <span className="text-ink/80">{e.source === node.id ? `→ ${name(e.target)}` : `← ${name(e.source)}`}{!e.certain && <span className="text-muted"> (incertaine)</span>}</span>
            </li>
          ))}
        </ul>
      </div>
    </Panel>
  )
}

function Mini({ k, label, v, c }: { k: string; label: string; v: number; c: string }) {
  return (
    <div className="rounded-xl bg-white/[.03] p-2.5 text-center" title={label}>
      <div className="mono text-[10px] text-muted">{k}</div>
      <div className="text-base mono mt-0.5" style={{ color: c }}>{Math.round(v * 100)}</div>
      <div className="text-[10px] text-muted">{label}</div>
    </div>
  )
}

/** Adversarial Evidence Reasoning : balance cosmique entre espace favorable et contradictoire. */
function Confront({ claim, onPick }: { claim: ClaimResult; onPick: (id: string) => void }) {
  const { favorable, contradictory, counterQuestions, dependencies } = claim.confrontation
  const fw = favorable.reduce((a, b) => a + b.weight, 0)
  const cw = contradictory.reduce((a, b) => a + b.weight, 0)
  const tilt = Math.max(-14, Math.min(14, (cw - fw) * 6))
  return (
    <section className="mt-10">
      <div className="eyebrow mb-3">Adversarial Evidence Reasoning</div>
      <h2 className="display text-4xl mb-2">Le système cherche à fragiliser sa propre conclusion</h2>
      <p className="text-muted mb-8 max-w-2xl">On ne compte pas les preuves : on pèse leur qualité, leur indépendance et leur contexte. Poids = |ln LR|.</p>

      <div className="grid lg:grid-cols-[1fr_280px_1fr] gap-6 items-start">
        <ArgList title="Espace favorable" color="#29C5E8" items={favorable} total={fw} onPick={onPick} empty="Aucun élément favorable identifié." />
        <div className="glass p-5 flex flex-col items-center">
          <svg viewBox="0 0 240 170" className="w-full" role="img" aria-label="Balance des preuves">
            <line x1="120" y1="40" x2="120" y2="150" stroke="#8C97B5" strokeOpacity=".5" />
            <path d="M95 150 h50" stroke="#8C97B5" strokeOpacity=".5" />
            <g transform={`rotate(${tilt} 120 40)`} style={{ transition: 'transform 1s cubic-bezier(.3,1.4,.5,1)' }}>
              <line x1="25" y1="40" x2="215" y2="40" stroke="#E8EDF7" strokeWidth="1.5" />
              <g transform="translate(25 40)"><line y2="40" stroke="#29C5E8" strokeOpacity=".5" /><circle cy="52" r={8 + Math.min(18, fw * 5)} fill="#29C5E8" fillOpacity=".75" style={{ filter: 'drop-shadow(0 0 10px #29C5E8)' }} /></g>
              <g transform="translate(215 40)"><line y2="40" stroke="#FF5D7A" strokeOpacity=".5" /><circle cy="52" r={8 + Math.min(18, cw * 5)} fill="#FF5D7A" fillOpacity=".75" style={{ filter: 'drop-shadow(0 0 10px #FF5D7A)' }} /></g>
            </g>
            <circle cx="120" cy="40" r="4" fill="#E6B85C" />
          </svg>
          <div className="flex justify-between w-full mono text-xs mt-2">
            <span className="text-cyan">Σ {num(fw)}</span><span className="text-danger">Σ {num(cw)}</span>
          </div>
        </div>
        <ArgList title="Espace contradictoire" color="#FF5D7A" items={contradictory} total={cw} onPick={onPick} empty="Aucun élément contradictoire identifié — ce qui ne prouve pas l’absence de contre-preuves." />
      </div>

      <div className="grid lg:grid-cols-2 gap-6 mt-6">
        <Panel title="Questions de confrontation" sub="Ce qu’un esprit critique demanderait avant de croire.">
          <ol className="space-y-2.5">
            {counterQuestions.map((q, i) => (
              <li key={i} className="flex gap-3 text-sm"><span className="mono text-gold text-xs mt-0.5">Q{i + 1}</span><span>{q}</span></li>
            ))}
          </ol>
        </Panel>
        <Panel title="Généalogie et dépendances" sub="Dix reprises d’un même communiqué ne font pas dix preuves.">
          {dependencies.length ? (
            <ul className="space-y-2.5 text-sm">{dependencies.map((d, i) => <li key={i} className="flex gap-3"><span className="text-gold">⟲</span>{d}</li>)}</ul>
          ) : <p className="text-sm text-muted">Aucune dépendance détectée entre les éléments de cette affirmation.</p>}
          <div className="mt-4 rounded-xl bg-white/[.03] p-3 text-xs text-muted">
            Indépendance mesurée : <span className="mono text-gold">I = {num(claim.vector.independence)}</span> — part des éléments sourcés provenant d’origines distinctes.
          </div>
        </Panel>
      </div>
    </section>
  )
}

function ArgList({ title, color, items, total, onPick, empty }: { title: string; color: string; items: ClaimResult['confrontation']['favorable']; total: number; onPick: (id: string) => void; empty: string }) {
  return (
    <div className="glass p-5">
      <div className="flex justify-between items-center mb-4">
        <h3 className="font-medium" style={{ color }}>{title}</h3>
        <span className="mono text-xs text-muted">{items.length} élément{items.length > 1 ? 's' : ''}</span>
      </div>
      {items.length === 0 && <p className="text-sm text-muted">{empty}</p>}
      <ul className="space-y-3">
        {items.map((a, i) => (
          <li key={i}>
            <button onClick={() => { onPick(a.nodeId); window.scrollTo({ top: 0, behavior: 'smooth' }) }} className="w-full text-left group">
              <div className="flex justify-between gap-3 text-sm">
                <span className="group-hover:underline decoration-dotted">{a.title}</span>
                <span className="mono text-xs shrink-0" style={{ color }}>{num(a.weight)}</span>
              </div>
              <div className="h-1 rounded-full bg-white/5 mt-1.5 overflow-hidden">
                <div className="h-full rounded-full" style={{ width: `${total ? (a.weight / total) * 100 : 0}%`, background: color }} />
              </div>
              <p className="text-xs text-muted mt-1 line-clamp-2">{a.detail}</p>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
