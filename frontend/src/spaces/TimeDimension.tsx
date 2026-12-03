import { useEffect, useMemo, useState } from 'react'
import type { ClaimResult, InvestigationDetail } from '../lib/types'
import { EVIDENCE_KINDS, VERDICT, fmtDate, num, pct } from '../lib/theme'
import { ClaimTabs, Panel, SpaceHeader, VerdictPill } from '../components/ui'

const LIFECYCLE = [
  { t: 'Émergence', d: 'L’affirmation apparaît.' },
  { t: 'Investigation', d: 'Sources et méthodes examinées.' },
  { t: 'Confrontation', d: 'Favorable vs contradictoire.' },
  { t: 'Évaluation', d: 'État de confiance et d’incertitude.' },
  { t: 'Réévaluation', d: 'De nouvelles preuves modifient l’état.' },
]

const DIMS: { k: keyof ClaimResult['vector']; s: string; label: string; c: string; goodUp: boolean | null }[] = [
  { k: 'confidence', s: 'C', label: 'Confiance', c: '#29C5E8', goodUp: null },
  { k: 'uncertainty', s: 'U', label: 'Incertitude', c: '#8B78F5', goodUp: false },
  { k: 'quality', s: 'Q', label: 'Qualité', c: '#4FE3A6', goodUp: true },
  { k: 'independence', s: 'I', label: 'Indépendance', c: '#E6B85C', goodUp: true },
  { k: 'disagreement', s: 'D', label: 'Désaccord', c: '#FF5D7A', goodUp: null },
]

export function TimeDimension({ detail, stateIdx, setStateIdx, claimId, onSelectClaim, onAddEvidence }: {
  detail: InvestigationDetail
  stateIdx: number
  setStateIdx: (i: number) => void
  claimId: string
  onSelectClaim: (id: string) => void
  onAddEvidence: (b: { claimId: string; kind: string; label: string; dependsOn?: string | null }) => Promise<void>
}) {
  const states = detail.states
  const state = states[stateIdx]
  const [cmpIdx, setCmpIdx] = useState(Math.max(0, stateIdx - 1))
  useEffect(() => { setCmpIdx(Math.max(0, stateIdx - 1)) }, [stateIdx])

  const series = states.map(s => s.claims.find(c => c.id === claimId) ?? s.claims[0])
  const claimB = series[stateIdx]
  const claimA = series[cmpIdx]
  const isLatest = stateIdx === states.length - 1
  const phaseIdx = state.version <= 1 ? 3 : 4

  return (
    <div>
      <SpaceHeader n="05" kicker="Time Dimension · la mémoire évolutive" title={<>La connaissance <em className="text-gold">dans le temps</em></>}>
        <span className="chip mono">{states.length} état{states.length > 1 ? 's' : ''} daté{states.length > 1 ? 's' : ''}</span>
      </SpaceHeader>
      <ClaimTabs state={state} claimId={claimId} onSelect={onSelectClaim} />

      {/* Cycle de vie */}
      <ol className="grid grid-cols-5 gap-2 mb-6 rise" aria-label="Cycle de vie de l'affirmation">
        {LIFECYCLE.map((l, i) => {
          const done = i < phaseIdx, now = i === phaseIdx
          return (
            <li key={l.t} className="relative">
              <div className="h-1 rounded-full mb-3" style={{ background: done || now ? 'linear-gradient(90deg,#29C5E8,#E6B85C)' : 'rgba(255,255,255,.06)', boxShadow: now ? '0 0 14px #E6B85C' : 'none' }} />
              <div className="mono text-[10px] text-muted">0{i + 1}</div>
              <div className={`text-sm font-medium ${now ? 'text-gold' : done ? '' : 'text-muted'}`}>{l.t}</div>
              <div className="text-[11px] text-muted hidden md:block">{l.d}</div>
            </li>
          )
        })}
      </ol>

      <Timeline series={series} states={states} stateIdx={stateIdx} cmpIdx={cmpIdx} onPick={setStateIdx} onPickCmp={setCmpIdx} />

      <div className="grid xl:grid-cols-[1.1fr_1fr] gap-6 mt-6">
        <Panel title="Comparer deux états" sub="Quelle preuve a été ajoutée, quel indicateur a changé, pourquoi le résultat a évolué.">
          <div className="flex flex-wrap items-center gap-3 mb-5 text-sm">
            <select className="field !w-auto !py-1.5" value={cmpIdx} onChange={e => setCmpIdx(+e.target.value)} aria-label="État de référence">
              {states.map((s, i) => <option key={i} value={i}>v{s.version} · {fmtDate(s.createdAt)}</option>)}
            </select>
            <span className="text-muted">→</span>
            <select className="field !w-auto !py-1.5" value={stateIdx} onChange={e => setStateIdx(+e.target.value)} aria-label="État comparé">
              {states.map((s, i) => <option key={i} value={i}>v{s.version} · {fmtDate(s.createdAt)}</option>)}
            </select>
          </div>
          <Diff a={claimA} b={claimB} trigger={state.trigger} same={cmpIdx === stateIdx} />
        </Panel>

        <Injector claim={series[states.length - 1]} isLatest={isLatest} onAdd={onAddEvidence} latestVersion={states[states.length - 1].version} />
      </div>
    </div>
  )
}

function Timeline({ series, states, stateIdx, cmpIdx, onPick, onPickCmp }: {
  series: ClaimResult[]; states: InvestigationDetail['states']; stateIdx: number; cmpIdx: number
  onPick: (i: number) => void; onPickCmp: (i: number) => void
}) {
  const W = 1000, H = 230, padX = 60, padY = 36
  const n = series.length
  const x = (i: number) => n === 1 ? W / 2 : padX + (i / (n - 1)) * (W - padX * 2)
  const y = (v: number) => H - padY - v * (H - padY * 2)
  const line = (k: 'confidence' | 'uncertainty') => series.map((c, i) => `${i ? 'L' : 'M'}${x(i)},${y(c.vector[k])}`).join(' ')
  return (
    <section className="glass corners p-5 rise" aria-label="Ligne temporelle des évaluations">
      <div className="flex flex-wrap justify-between gap-2 mb-2">
        <span className="hud-label">Ligne du temps · clic = afficher cet état partout · Maj+clic = état de référence</span>
        <span className="flex gap-4 text-[11px] text-muted">
          <span className="flex items-center gap-1.5"><span className="w-4 h-0.5 bg-cyan" /> Confiance C</span>
          <span className="flex items-center gap-1.5"><span className="w-4 border-t border-dashed border-violet" /> Incertitude U</span>
        </span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
        {[0, .5, 1].map(v => <line key={v} x1={padX} x2={W - padX} y1={y(v)} y2={y(v)} stroke="#8C97B5" strokeOpacity={v === .5 ? .25 : .1} strokeDasharray="3 5" />)}
        {n > 1 && <path d={line('uncertainty')} fill="none" stroke="#8B78F5" strokeWidth="1.4" strokeDasharray="5 5" />}
        {n > 1 && <path d={line('confidence')} fill="none" stroke="#29C5E8" strokeWidth="2" style={{ filter: 'drop-shadow(0 0 6px #29C5E8)' }} />}
        {series.map((c, i) => {
          const v = VERDICT[c.verdict.code]
          const active = i === stateIdx, ref = i === cmpIdx && cmpIdx !== stateIdx
          return (
            <g key={i} className="cursor-pointer" onClick={e => (e.shiftKey ? onPickCmp(i) : onPick(i))}
              role="button" tabIndex={0} aria-label={`Version ${states[i].version} : ${v.label}`}
              onKeyDown={e => { if (e.key === 'Enter') onPick(i) }}>
              <circle cx={x(i)} cy={y(c.vector.confidence)} r="16" fill="transparent" />
              {active && <circle cx={x(i)} cy={y(c.vector.confidence)} r="15" fill="none" stroke={v.color} strokeOpacity=".7" />}
              {ref && <circle cx={x(i)} cy={y(c.vector.confidence)} r="13" fill="none" stroke="#8C97B5" strokeDasharray="2 3" />}
              <path transform={`translate(${x(i)} ${y(c.vector.confidence)})`} d="M0,-8 Q2,-2 8,0 Q2,2 0,8 Q-2,2 -8,0 Q-2,-2 0,-8Z"
                fill={v.color} style={{ filter: `drop-shadow(0 0 8px ${v.color})` }} />
              <text x={x(i)} y={H - 10} textAnchor="middle" fontSize="11" fill={active ? '#fff' : '#8C97B5'} className="mono">v{states[i].version}</text>
              <text x={x(i)} y={y(c.vector.confidence) - 20} textAnchor="middle" fontSize="10" fill={v.color} className="mono">{pct(c.vector.confidence)}</text>
            </g>
          )
        })}
      </svg>
      <p className="text-sm mt-1"><span className="mono text-[11px] text-gold mr-2">v{states[stateIdx].version}</span>{states[stateIdx].trigger}</p>
    </section>
  )
}

function Diff({ a, b, trigger, same }: { a: ClaimResult; b: ClaimResult; trigger: string; same: boolean }) {
  const added = b.hypotheticalEvidence.filter(h => !a.hypotheticalEvidence.some(x => x.id === h.id))
  const removed = a.hypotheticalEvidence.filter(h => !b.hypotheticalEvidence.some(x => x.id === h.id))
  const verdictChanged = a.verdict.code !== b.verdict.code
  if (same) return <p className="text-sm text-muted">Sélectionnez deux états différents pour les comparer.</p>
  return (
    <div>
      <div className="flex flex-wrap items-center gap-3 mb-5">
        <VerdictPill code={a.verdict.code} /><span className="text-muted">→</span><VerdictPill code={b.verdict.code} />
        <span className="text-xs" style={{ color: verdictChanged ? '#E6B85C' : '#8C97B5' }}>{verdictChanged ? 'Le verdict a changé' : 'Verdict inchangé'}</span>
      </div>
      <table className="w-full text-sm">
        <tbody>
          {DIMS.map(d => {
            const va = a.vector[d.k] as number, vb = b.vector[d.k] as number
            const delta = vb - va
            const tone = Math.abs(delta) < 0.005 ? '#8C97B5' : d.goodUp === null ? d.c : (delta > 0) === d.goodUp ? '#4FE3A6' : '#FF5D7A'
            return (
              <tr key={d.k} className="border-b border-white/5">
                <td className="py-2"><span className="mono mr-2" style={{ color: d.c }}>{d.s}</span>{d.label}</td>
                <td className="py-2 mono text-right text-muted">{num(va)}</td>
                <td className="py-2 text-center text-muted">→</td>
                <td className="py-2 mono">{num(vb)}</td>
                <td className="py-2 mono text-right" style={{ color: tone }}>{delta >= 0 ? '+' : ''}{num(delta)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <div className="mt-5 text-sm space-y-2">
        <div className="hud-label">Pourquoi ce changement ?</div>
        {added.length === 0 && removed.length === 0 && <p className="text-muted">Aucune preuve ajoutée entre ces deux états.</p>}
        {added.map(h => (
          <p key={h.id} className="flex gap-2"><span className="text-ok">＋</span><span>{EVIDENCE_KINDS.find(k => k.kind === h.kind)?.label}{h.label && <> — « {h.label} »</>}{h.kind === 'reprise' && <span className="text-gold"> (dépendante : apport neutralisé)</span>}</span></p>
        ))}
        {removed.map(h => <p key={h.id} className="flex gap-2 text-muted"><span>－</span>{h.label || h.kind}</p>)}
        {added.length > 0 && <p className="text-xs text-muted pt-1">Dernier déclencheur : {trigger}</p>}
      </div>
    </div>
  )
}

function Injector({ claim, isLatest, onAdd, latestVersion }: {
  claim: ClaimResult; isLatest: boolean; latestVersion: number
  onAdd: (b: { claimId: string; kind: string; label: string; dependsOn?: string | null }) => Promise<void>
}) {
  const [kind, setKind] = useState('etude_favorable')
  const [label, setLabel] = useState('')
  const [dependsOn, setDependsOn] = useState<string>('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const targets = useMemo(() => claim.graph.nodes.filter(n => ['source', 'ref-support', 'hyp-support'].includes(n.type) && n.independent), [claim])

  const submit = async () => {
    setBusy(true); setErr(null)
    try {
      await onAdd({ claimId: claim.id, kind, label, dependsOn: kind === 'reprise' ? dependsOn || null : null })
      setLabel('')
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Panel title="Injecteur de preuves" sub="Simulez une nouvelle preuve et observez comment l’évaluation se transforme. Les preuves simulées sont signalées comme telles partout.">
      {!isLatest && <p className="text-xs text-gold mb-3">Vous consultez un état passé : la preuve sera ajoutée à l’état le plus récent (v{latestVersion}).</p>}
      <div className="grid sm:grid-cols-2 gap-2">
        {EVIDENCE_KINDS.map(k => {
          const c = k.tone === 'pos' ? '#29C5E8' : k.tone === 'neg' ? '#FF5D7A' : '#E6B85C'
          const active = k.kind === kind
          return (
            <button key={k.kind} onClick={() => setKind(k.kind)} aria-pressed={active}
              className="text-left rounded-xl px-3 py-2.5 border transition-all"
              style={{ borderColor: active ? c : 'rgba(140,170,255,.14)', background: active ? `${c}14` : 'rgba(255,255,255,.02)', boxShadow: active ? `0 0 18px -6px ${c}` : 'none' }}>
              <div className="text-sm">{k.label}</div>
              <div className="mono text-[11px]" style={{ color: c }}>LR {k.lr}</div>
            </button>
          )
        })}
      </div>
      <label className="block mt-4">
        <span className="hud-label">Description (facultatif)</span>
        <input className="field mt-1.5" value={label} maxLength={120} onChange={e => setLabel(e.target.value)}
          placeholder="ex. Essai randomisé, 2 400 participants, revue à comité de lecture" />
      </label>
      {kind === 'reprise' && (
        <label className="block mt-3">
          <span className="hud-label">Reprend quelle source ?</span>
          <select className="field mt-1.5" value={dependsOn} onChange={e => setDependsOn(e.target.value)}>
            <option value="">Automatique (dernière preuve favorable)</option>
            {targets.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
          <span className="text-[11px] text-muted">Une reprise partage l’origine de sa source : le moteur bayésien la neutralise : le groupe ne compte qu’une fois.</span>
        </label>
      )}
      {err && <p className="text-sm text-danger mt-3">{err}</p>}
      <button className="btn btn-primary w-full mt-5" disabled={busy} onClick={submit}>
        {busy ? 'Réévaluation en cours…' : 'Injecter dans l’univers et réévaluer'}
      </button>
    </Panel>
  )
}
