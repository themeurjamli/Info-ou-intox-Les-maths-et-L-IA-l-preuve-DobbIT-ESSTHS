import { useEffect, useMemo, useState } from 'react'
import type { AnalysisResult, ClaimResult, VerdictCode } from '../lib/types'
import { OUTCOME_ORDER, VERDICT, num, pct } from '../lib/theme'
import { criteriaValues, fuzzySolidity, membership, replayBayes } from '../lib/math'
import { ClaimTabs, Panel, SpaceHeader } from '../components/ui'
import { Tex } from '../components/Tex'

export function MathCore({ state, claim, onSelectClaim }: { state: AnalysisResult; claim: ClaimResult; onSelectClaim: (id: string) => void }) {
  return (
    <div>
      <SpaceHeader n="04" kicker="Mathematics Core · chaque mathématique a une mission" title={<>Le cœur <em className="text-ok">mathématique</em></>}>
        <span className="chip">Exploration interactive : les curseurs ne modifient pas l’analyse enregistrée</span>
      </SpaceHeader>
      <ClaimTabs state={state} claimId={claim.id} onSelect={onSelectClaim} />

      <VectorBand claim={claim} />

      <div className="grid xl:grid-cols-2 gap-6 mt-6">
        <BayesPanel claim={claim} />
        <ShannonPanel claim={claim} />
        <FuzzyPanel claim={claim} />
        <QuantumPanel claim={claim} />
      </div>

      <Panel className="mt-6" title="Méthodes appliquées et limites" sub="Ce que les mathématiques peuvent — et ne peuvent pas — dire.">
        <div className="grid md:grid-cols-2 gap-6 text-sm">
          <ul className="space-y-2">{claim.methods.map(m => <li key={m} className="flex gap-2"><span className="text-ok">∴</span>{m}</li>)}</ul>
          <ul className="space-y-2">{claim.limits.map(m => <li key={m} className="flex gap-2"><span className="text-gold">⚠</span><span className="text-ink/85">{m}</span></li>)}</ul>
        </div>
      </Panel>
    </div>
  )
}

// ------------------------------------------------------------------ V(A,t)
function VectorBand({ claim }: { claim: ClaimResult }) {
  const v = claim.vector
  const dims = [
    { k: 'C', label: 'Confiance', v: v.confidence, c: '#29C5E8', m: 'Bayes' },
    { k: 'U', label: 'Incertitude', v: v.uncertainty, c: '#8B78F5', m: 'Shannon' },
    { k: 'Q', label: 'Qualité', v: v.quality, c: '#4FE3A6', m: 'Logique floue' },
    { k: 'I', label: 'Indépendance', v: v.independence, c: '#E6B85C', m: 'Graphe' },
    { k: 'D', label: 'Désaccord', v: v.disagreement, c: '#FF5D7A', m: 'Confrontation' },
  ]
  const R = 120, cx = 160, cy = 150
  const pts = dims.map((d, i) => {
    const a = (i / dims.length) * Math.PI * 2 - Math.PI / 2
    return { ...d, ax: cx + Math.cos(a) * R, ay: cy + Math.sin(a) * R, x: cx + Math.cos(a) * R * Math.max(.04, d.v), y: cy + Math.sin(a) * R * Math.max(.04, d.v) }
  })
  return (
    <section className="glass corners p-6 grid lg:grid-cols-[320px_1fr] gap-8 items-center rise">
      <svg viewBox="0 0 320 300" className="w-full max-w-[320px] mx-auto" role="img" aria-label="Constellation du vecteur V(A,t)">
        {[.25, .5, .75, 1].map(r => (
          <polygon key={r} points={pts.map((_, i) => {
            const a = (i / dims.length) * Math.PI * 2 - Math.PI / 2
            return `${cx + Math.cos(a) * R * r},${cy + Math.sin(a) * R * r}`
          }).join(' ')} fill="none" stroke="#8C97B5" strokeOpacity={r === 1 ? .3 : .12} />
        ))}
        {pts.map(p => <line key={p.k} x1={cx} y1={cy} x2={p.ax} y2={p.ay} stroke="#8C97B5" strokeOpacity=".15" />)}
        <polygon points={pts.map(p => `${p.x},${p.y}`).join(' ')} fill="#29C5E8" fillOpacity=".12" stroke="#bfefff" strokeOpacity=".8" strokeWidth="1.2" style={{ transition: 'all .8s' }} />
        {pts.map(p => (
          <g key={p.k}>
            <circle cx={p.x} cy={p.y} r="5" fill={p.c} style={{ filter: `drop-shadow(0 0 8px ${p.c})`, transition: 'all .8s' }} />
            <text x={p.ax + (p.ax - cx) * .18} y={p.ay + (p.ay - cy) * .18 + 4} textAnchor="middle" fontSize="13" fill={p.c} className="mono">{p.k}</text>
          </g>
        ))}
      </svg>
      <div>
        <div className="eyebrow mb-3">Fiche d’évaluation multidimensionnelle</div>
        <Tex block>{String.raw`V(A,t) = \big(\,C,\; U,\; Q,\; I,\; D,\; T\,\big)`}</Tex>
        <p className="text-sm text-muted mt-2 mb-5">Chaque dimension conserve son sens scientifique. Aucune n’est fusionnée arbitrairement dans un score unique.</p>
        <div className="grid sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {dims.map(d => (
            <div key={d.k} className="rounded-xl bg-white/[.03] p-3">
              <div className="flex justify-between items-baseline"><span className="mono text-sm" style={{ color: d.c }}>{d.k}</span><span className="mono text-lg">{num(d.v)}</span></div>
              <div className="text-xs mt-1">{d.label}</div>
              <div className="text-[10px] text-muted">{d.m}</div>
            </div>
          ))}
          <div className="rounded-xl bg-white/[.03] p-3">
            <div className="flex justify-between items-baseline"><span className="mono text-sm text-gold">T</span><span className="mono text-lg">v{v.time}</span></div>
            <div className="text-xs mt-1">État temporel</div>
            <div className="text-[10px] text-muted">{v.phase}</div>
          </div>
        </div>
      </div>
    </section>
  )
}

// ------------------------------------------------------------------ BAYES
function BayesPanel({ claim }: { claim: ClaimResult }) {
  const { steps, prior, posterior } = claim.bayes
  const [p0, setP0] = useState(prior)
  const [hover, setHover] = useState<number | null>(null)
  useEffect(() => setP0(prior), [claim.id, prior])
  const base = useMemo(() => replayBayes(prior, steps), [prior, steps])
  const alt = useMemo(() => replayBayes(p0, steps), [p0, steps])
  const Wd = 520, Hd = 220, pad = 34
  const x = (i: number) => pad + (i / Math.max(1, steps.length)) * (Wd - pad * 2)
  const y = (p: number) => Hd - pad - p * (Hd - pad * 2)
  const path = (pts: number[]) => pts.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p)}`).join(' ')

  return (
    <Panel title={<>Moteur bayésien <span className="text-muted text-sm font-normal">— l’évolution de la confiance</span></>}
      right={<span className="mono text-cyan text-lg">{pct(posterior)}</span>}>
      <div className="flex flex-wrap gap-x-8 gap-y-2 mb-3 text-[15px]">
        <Tex>{String.raw`P(H\mid E)=\frac{P(E\mid H)\,P(H)}{P(E)}`}</Tex>
        <Tex>{String.raw`O(H\mid E)=O(H)\cdot \mathrm{LR}_{\text{rep}}^{1/n}`}</Tex>
      </div>
      <svg viewBox={`0 0 ${Wd} ${Hd}`} className="w-full" role="img" aria-label="Trajectoire de la probabilité a posteriori">
        {[0, .25, .5, .75, 1].map(p => (
          <g key={p}>
            <line x1={pad} x2={Wd - pad} y1={y(p)} y2={y(p)} stroke="#8C97B5" strokeOpacity={p === .5 ? .35 : .1} strokeDasharray={p === .5 ? '4 4' : undefined} />
            <text x={pad - 6} y={y(p) + 3} textAnchor="end" fontSize="9" fill="#8C97B5" className="mono">{p * 100}</text>
          </g>
        ))}
        <path d={`${path(base)} L${x(steps.length)},${y(0)} L${x(0)},${y(0)}Z`} fill="#29C5E8" fillOpacity=".07" />
        {p0 !== prior && <path d={path(alt)} fill="none" stroke="#E6B85C" strokeWidth="1.5" strokeDasharray="5 4" />}
        <path d={path(base)} fill="none" stroke="#29C5E8" strokeWidth="2" style={{ filter: 'drop-shadow(0 0 6px #29C5E8)' }} />
        {base.map((p, i) => (
          <g key={i} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
            <circle cx={x(i)} cy={y(p)} r="12" fill="transparent" />
            <circle cx={x(i)} cy={y(p)} r={hover === i ? 5 : 3.5}
              fill={i === 0 ? '#E8EDF7' : steps[i - 1].effectiveLr >= 1 ? '#29C5E8' : '#FF5D7A'} />
          </g>
        ))}
        <text x={x(0)} y={Hd - 10} fontSize="9" fill="#8C97B5" textAnchor="middle" className="mono">a priori</text>
      </svg>
      <div className="min-h-[44px] text-sm rounded-xl bg-white/[.03] px-3 py-2">
        {hover === null || hover === 0
          ? <span className="text-muted">Survolez un point : chaque étape est un élément de preuve multiplié par son rapport de vraisemblance.</span>
          : (() => {
              const s = steps[hover - 1]
              return <span><span className="mono text-xs text-muted mr-2">É{hover}</span>{s.label} — LR <span className="mono">{num(s.lr)}</span>{s.lr !== s.effectiveLr && <> → <span className="mono text-gold">{num(s.effectiveLr)}</span> (dépendance)</>} · P = <span className="mono">{pct(s.posterior, 1)}</span></span>
            })()}
      </div>
      <label className="block mt-4">
        <div className="flex justify-between text-xs mb-1">
          <span className="text-muted">Et si l’on partait d’un autre a priori ? <Tex>{'P(H)'}</Tex></span>
          <span className="mono text-gold">{pct(p0)} → {pct(alt[alt.length - 1], 1)}</span>
        </div>
        <input type="range" min={0.02} max={0.98} step={0.01} value={p0} onChange={e => setP0(+e.target.value)} className="slider" />
      </label>
      {steps.length === 0 && <p className="text-xs text-muted mt-2">Aucun élément informatif : la probabilité reste à son a priori de 50 %.</p>}
      <p className="text-[11px] text-muted mt-3">Correction de dépendance : les n éléments d’une même origine reçoivent chacun LR<sub>rep</sub><sup>1/n</sup> (LR<sub>rep</sub> = le plus informatif du groupe) : le groupe compte une seule fois. Une mise à jour naïve gonflerait artificiellement la confiance.</p>
    </Panel>
  )
}

// ------------------------------------------------------------------ SHANNON
function ShannonPanel({ claim }: { claim: ClaimResult }) {
  const s = claim.shannon
  const U = claim.vector.uncertainty
  return (
    <Panel title={<>Moteur de Shannon <span className="text-muted text-sm font-normal">— la mesure de l’incertitude</span></>}
      right={<span className="mono text-violet text-lg">{num(s.entropy)} bit</span>}>
      <Tex block>{String.raw`H(X) = -\sum_{i=1}^{4} p_i \log_2 p_i \qquad U = \max\!\Big(\frac{H}{\log_2 4},\ p_{\text{indét.}}\Big)`}</Tex>
      <div className="grid sm:grid-cols-[200px_1fr] gap-5 items-center mt-2">
        {/* Horizon des événements : le disque s'élargit et s'agite avec l'entropie */}
        <svg viewBox="0 0 200 200" className="w-full max-w-[200px] mx-auto" role="img" aria-label={`Incertitude normalisée ${pct(U)}`}>
          <defs>
            <radialGradient id="disk">
              <stop offset=".35" stopColor="#000" />
              <stop offset=".42" stopColor="#E6B85C" stopOpacity=".9" />
              <stop offset=".6" stopColor="#8B78F5" stopOpacity=".55" />
              <stop offset="1" stopColor="#29C5E8" stopOpacity="0" />
            </radialGradient>
          </defs>
          <g style={{ transform: 'rotate(-12deg)', transformOrigin: '100px 100px' }}>
            <ellipse cx="100" cy="100" rx={40 + U * 55} ry={(40 + U * 55) * .38} fill="url(#disk)" opacity={.5 + U * .5} />
            {[0, 1, 2].map(i => (
              <ellipse key={i} cx="100" cy="100" rx={46 + U * 50 - i * 8} ry={(46 + U * 50 - i * 8) * .38} fill="none"
                stroke="#E6B85C" strokeOpacity={.25 + U * .3} strokeDasharray={`${2 + i} ${6 + (1 - U) * 10}`}
                className="spin-slow" style={{ animationDuration: `${8 + i * 5 - U * 5}s` }} />
            ))}
          </g>
          <circle cx="100" cy="100" r="26" fill="#000" stroke="#E6B85C" strokeOpacity=".4" />
          <text x="100" y="104" textAnchor="middle" fontSize="14" fill="#E8EDF7" className="mono">{Math.round(U * 100)}%</text>
        </svg>
        <div className="space-y-3">
          {OUTCOME_ORDER.map((k: VerdictCode) => (
            <div key={k}>
              <div className="flex justify-between text-xs mb-1"><span>{VERDICT[k].label}</span><span className="mono" style={{ color: VERDICT[k].color }}>{pct(s.distribution[k], 1)}</span></div>
              <div className="h-2 rounded-full bg-white/5 overflow-hidden">
                <div className="h-full rounded-full transition-all duration-700" style={{ width: `${s.distribution[k] * 100}%`, background: VERDICT[k].color, boxShadow: `0 0 10px ${VERDICT[k].color}` }} />
              </div>
            </div>
          ))}
          <p className="text-[11px] text-muted pt-1">Suffisance des éléments : <span className="mono text-ink">{pct(s.sufficiency)}</span>. Une distribution concentrée = conclusion stable ; étalée = plusieurs possibilités restent ouvertes.</p>
        </div>
      </div>
    </Panel>
  )
}

// ------------------------------------------------------------------ FLOU
function FuzzyPanel({ claim }: { claim: ClaimResult }) {
  const original = useMemo(() => criteriaValues(claim.fuzzy.criteria), [claim])
  const [vals, setVals] = useState(original)
  useEffect(() => setVals(original), [original])
  const live = useMemo(() => fuzzySolidity(vals), [vals])
  const changed = Object.keys(vals).some(k => Math.abs(vals[k] - original[k]) > 1e-6)
  const cat = live.solidity >= .62 ? 'Élevée' : live.solidity >= .38 ? 'Moyenne' : 'Faible'
  const catColor = cat === 'Élevée' ? '#4FE3A6' : cat === 'Moyenne' ? '#E6B85C' : '#FF5D7A'

  return (
    <Panel title={<>Logique floue <span className="text-muted text-sm font-normal">— évaluation multidimensionnelle</span></>}
      right={<span className="mono text-lg" style={{ color: catColor }}>{num(live.solidity)}</span>}>
      <div className="flex items-center justify-between gap-3 mb-4">
        <Tex>{String.raw`\mu_{\text{faible}},\ \mu_{\text{moyen}},\ \mu_{\text{élevé}} : [0,1]\to[0,1]`}</Tex>
        {changed && <button className="text-xs text-cyan hover:underline" onClick={() => setVals(original)}>Réinitialiser</button>}
      </div>
      <div className="space-y-4">
        {claim.fuzzy.criteria.map(c => {
          const x = vals[c.key]
          const m = membership(x)
          return (
            <div key={c.key}>
              <div className="flex justify-between items-baseline text-sm">
                <span>{c.label}</span>
                <span className="mono text-xs text-muted">
                  <span title="faible" style={{ color: '#FF5D7A', opacity: .4 + m.low * .6 }}>{num(m.low)}</span> · <span title="moyen" style={{ color: '#E6B85C', opacity: .4 + m.medium * .6 }}>{num(m.medium)}</span> · <span title="élevé" style={{ color: '#4FE3A6', opacity: .4 + m.high * .6 }}>{num(m.high)}</span>
                </span>
              </div>
              <div className="relative">
                <svg viewBox="0 0 100 18" preserveAspectRatio="none" className="w-full h-5 block" aria-hidden>
                  <polyline points="0,2 50,18" fill="none" stroke="#FF5D7A" strokeOpacity=".5" strokeWidth=".8" vectorEffect="non-scaling-stroke" />
                  <polyline points="20,18 50,2 80,18" fill="none" stroke="#E6B85C" strokeOpacity=".5" strokeWidth=".8" vectorEffect="non-scaling-stroke" />
                  <polyline points="50,18 100,2" fill="none" stroke="#4FE3A6" strokeOpacity=".5" strokeWidth=".8" vectorEffect="non-scaling-stroke" />
                  <line x1={x * 100} x2={x * 100} y1="0" y2="18" stroke="#fff" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
                </svg>
                <input type="range" min={0} max={1} step={0.01} value={x} aria-label={c.label}
                  onChange={e => setVals(v => ({ ...v, [c.key]: +e.target.value }))} className="slider -mt-1" />
              </div>
              <p className="text-[11px] text-muted">{c.reasons.join(' · ')}</p>
            </div>
          )
        })}
      </div>
      <div className="mt-5">
        <div className="hud-label mb-2">Règles d’inférence (Sugeno, min/max)</div>
        <ul className="space-y-1.5">
          {claim.fuzzy.rules.map((r, i) => {
            const s = live.strengths[i]
            const c = r.output === 'elevee' ? '#4FE3A6' : r.output === 'moyenne' ? '#E6B85C' : '#FF5D7A'
            return (
              <li key={i} className="text-[12px] flex items-center gap-3" style={{ opacity: s > 0 ? 1 : .4 }}>
                <span className="w-14 h-1 rounded-full bg-white/5 overflow-hidden shrink-0"><span className="block h-full" style={{ width: `${s * 100}%`, background: c }} /></span>
                <span className="flex-1">{r.rule}</span>
                <span className="mono text-muted">{num(s)}</span>
              </li>
            )
          })}
        </ul>
        <p className="text-[11px] text-muted mt-3">Défuzzification : moyenne pondérée des sorties (faible 0,15 · moyenne 0,50 · élevée 0,85). Solidité <span style={{ color: catColor }}>{cat.toLowerCase()}</span>{changed && ' (scénario exploratoire)'}.</p>
      </div>
    </Panel>
  )
}

// ------------------------------------------------------------------ QUANTUM
function QuantumPanel({ claim }: { claim: ClaimResult }) {
  const q = claim.quantum
  const colors = ['#4FE3A6', '#29C5E8', '#E6B85C', '#FF5D7A']
  return (
    <Panel title={<>Moteur quantum-inspired <span className="text-muted text-sm font-normal">— exploration d’hypothèses</span></>}
      right={<span className="chip text-[10px] text-gold border-gold/40">EXPÉRIMENTAL</span>}>
      <Tex block>{String.raw`|\psi\rangle = \sum_{i=1}^{4} \alpha_i\,|H_i\rangle,\qquad P(H_i)=|\alpha_i|^2`}</Tex>
      <div className="grid sm:grid-cols-[200px_1fr] gap-5 items-center">
        <svg viewBox="-110 -110 220 220" className="w-full max-w-[200px] mx-auto" role="img" aria-label="Amplitudes complexes des hypothèses">
          <circle r="90" fill="none" stroke="#8C97B5" strokeOpacity=".25" />
          <circle r="45" fill="none" stroke="#8C97B5" strokeOpacity=".1" />
          <line x1="-100" x2="100" stroke="#8C97B5" strokeOpacity=".2" />
          <line y1="-100" y2="100" stroke="#8C97B5" strokeOpacity=".2" />
          <text x="96" y="-4" fontSize="8" fill="#8C97B5" textAnchor="end">Re</text>
          <text x="4" y="-94" fontSize="8" fill="#8C97B5">Im</text>
          {q.hypotheses.map((h, i) => (
            <g key={h.key}>
              <line x1="0" y1="0" x2={h.re * 90} y2={-h.im * 90} stroke={colors[i]} strokeWidth="2.2" style={{ filter: `drop-shadow(0 0 4px ${colors[i]})`, transition: 'all .8s' }} />
              <circle cx={h.re * 90} cy={-h.im * 90} r="4" fill={colors[i]} />
              <text x={h.re * 90 + (h.re >= 0 ? 7 : -7)} y={-h.im * 90 - 6} fontSize="9" fill={colors[i]} textAnchor={h.re >= 0 ? 'start' : 'end'} className="mono">{h.key}</text>
            </g>
          ))}
        </svg>
        <div className="space-y-2.5">
          {q.hypotheses.map((h, i) => (
            <div key={h.key}>
              <div className="flex justify-between text-xs mb-1">
                <span><span className="mono mr-2" style={{ color: colors[i] }}>{h.key}</span>{h.label}</span>
                <span className="mono">{pct(h.probability, 1)}</span>
              </div>
              <div className="h-1.5 rounded-full bg-white/5 overflow-hidden"><div className="h-full rounded-full transition-all duration-700" style={{ width: `${h.probability * 100}%`, background: colors[i] }} /></div>
            </div>
          ))}
          <p className="text-[11px] text-muted">Fidélité à l’état initial (superposition uniforme) : <span className="mono text-ink">{num(q.fidelity)}</span></p>
        </div>
      </div>
      <details className="mt-4 text-xs">
        <summary className="cursor-pointer text-muted hover:text-ink">Opérateurs appliqués ({q.operations.length})</summary>
        <ol className="mt-2 space-y-1 mono text-[11px] text-ink/75 max-h-40 overflow-y-auto">
          {q.operations.map((o, i) => <li key={i}>U{i + 1} = {o}</li>)}
        </ol>
      </details>
      <p className="text-[11px] text-gold/90 mt-3">{q.note}</p>
    </Panel>
  )
}
