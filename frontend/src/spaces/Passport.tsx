import { useEffect, useMemo, useState, type ReactNode } from 'react'
import type { AnalysisResult, ClaimResult, InvestigationDetail } from '../lib/types'
import { VERDICT, fmtDate, num, pct } from '../lib/theme'
import { fingerprint, rng } from '../lib/math'
import { ClaimTabs, SpaceHeader } from '../components/ui'

export function Passport({ detail, state, claim, onSelectClaim }: {
  detail: InvestigationDetail; state: AnalysisResult; claim: ClaimResult; onSelectClaim: (id: string) => void
}) {
  const [hash, setHash] = useState('')
  const [copied, setCopied] = useState(false)
  const payload = useMemo(() => JSON.stringify({ investigation: detail.id, version: state.version, createdAt: state.createdAt, claim }), [detail.id, state, claim])
  useEffect(() => { fingerprint(payload).then(setHash) }, [payload])

  const v = VERDICT[claim.verdict.code]
  const docNo = `VQ-${String(detail.id).padStart(4, '0')}-${claim.id.toUpperCase()}-V${state.version}`
  const history = detail.states.map(s => ({ s, c: s.claims.find(x => x.id === claim.id) ?? s.claims[0] }))
  const sources = claim.graph.nodes.filter(n => ['source', 'repost', 'ref-support', 'ref-contradict', 'ref-nuance', 'hyp-support', 'hyp-contradict'].includes(n.type))
  const mrz = `${docNo}<<${v.short.toUpperCase().replace(/[^A-Z]/g, '')}<<C${Math.round(claim.vector.confidence * 100)}<U${Math.round(claim.vector.uncertainty * 100)}<Q${Math.round(claim.vector.quality * 100)}`.padEnd(60, '<').slice(0, 60)
  const mrz2 = `${(hash || '0'.repeat(64)).slice(0, 44).toUpperCase()}<<${new Date(state.createdAt).toISOString().slice(0, 10).replace(/-/g, '')}`.padEnd(60, '<').slice(0, 60)

  const download = () => {
    const blob = new Blob([JSON.stringify({ document: docNo, sha256: hash, generatedAt: new Date().toISOString(), externalVerification: state.externalVerification, aiMode: state.aiMode, evaluation: claim, history: history.map(h => ({ version: h.s.version, date: h.s.createdAt, trigger: h.s.trigger, verdict: h.c.verdict.code, vector: h.c.vector })) }, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `truth-passport-${docNo}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }
  const copy = async () => {
    try { await navigator.clipboard.writeText(hash); setCopied(true); setTimeout(() => setCopied(false), 1600) } catch { /* presse-papiers indisponible */ }
  }

  return (
    <div>
      <div className="no-print">
        <SpaceHeader n="06" kicker="Truth Passport · traçabilité de l’évaluation" title={<>Le passeport de <em style={{ color: '#FF8FA3' }}>connaissance</em></>}>
          <button className="btn btn-ghost !py-2 text-sm" onClick={copy}>{copied ? 'Empreinte copiée ✓' : 'Copier l’empreinte'}</button>
          <button className="btn btn-ghost !py-2 text-sm" onClick={download}>Exporter JSON</button>
          <button className="btn btn-primary !py-2 text-sm" onClick={() => window.print()}>Imprimer / PDF</button>
        </SpaceHeader>
        <ClaimTabs state={state} claimId={claim.id} onSelect={onSelectClaim} />
        <p className="text-sm text-muted mb-6 max-w-3xl">Le passeport ne certifie pas qu’une affirmation est vraie. Il conserve un <span className="text-ink">état documenté</span> de son évaluation à un instant donné, rendu auditable par son empreinte cryptographique.</p>
      </div>

      <article className="print-area grid lg:grid-cols-[minmax(0,420px)_1fr] rounded-[28px] overflow-hidden border border-white/10 shadow-[0_40px_120px_-40px_rgba(0,0,0,.9)] rise"
        style={{ background: 'linear-gradient(150deg,#121c3a,#0a1024)' }}>
        {/* ------------------------------------------------ PAGE D'IDENTITÉ */}
        <section className="relative p-8 guilloche border-b lg:border-b-0 lg:border-r border-white/10 overflow-hidden">
          <div className="holo absolute inset-0 pointer-events-none opacity-60" aria-hidden />
          <div className="relative">
            <div className="flex justify-between items-start">
              <div>
                <div className="mono text-[10px] tracking-[.3em] text-muted">VERITAS-Q · LABORATOIRE ÉPISTÉMIQUE</div>
                <h2 className="display text-4xl mt-2">Truth Passport</h2>
                <div className="display italic text-lg text-ink/70">Passeport de connaissance</div>
              </div>
              <div className="mono text-[10px] text-right text-muted">N°<br /><span className="text-ink text-xs">{docNo}</span></div>
            </div>

            <div className="relative flex justify-center my-7">
              <Seal hash={hash} color={v.color} />
              <div className="absolute -right-1 bottom-2 rotate-[-14deg] rounded-xl px-3 py-1.5 border-2 mono text-xs tracking-widest"
                style={{ borderColor: v.color, color: v.color, background: `${v.color}12` }}>
                {v.short.toUpperCase()}
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
              <Field k="Investigation" v={`#${String(detail.id).padStart(3, '0')}`} />
              <Field k="Version" v={`v${state.version} · ${claim.vector.phase}`} />
              <Field k="Date de l’analyse" v={fmtDate(state.createdAt)} />
              <Field k="Extraction" v={state.aiMode === 'claude' ? 'IA Claude' : 'Heuristique'} />
              <Field k="Vérification externe" v={state.externalVerification.startsWith('Partielle') ? 'Référentiel local' : 'Non réalisée'} />
              <Field k="Type" v={claim.type} />
            </dl>

            <div className="mt-6 text-[10px] mono text-muted break-all">SHA-256 · {hash || 'calcul…'}</div>
            <div className="mt-5 rounded-lg bg-black/30 px-3 py-2 mono text-[10.5px] leading-relaxed tracking-[.12em] text-ink/80 overflow-hidden">
              <div className="truncate">{mrz}</div>
              <div className="truncate">{mrz2}</div>
            </div>
          </div>
        </section>

        {/* ------------------------------------------------ 12 RUBRIQUES */}
        <section className="p-8">
          <Section n={1} t="Affirmation étudiée">
            <p className="display text-2xl leading-snug">« {claim.text} »</p>
          </Section>
          <div className="grid md:grid-cols-2 gap-x-8">
            <Section n={2} t="Date de l’analyse"><p>{new Date(state.createdAt).toLocaleString('fr-FR', { dateStyle: 'full', timeStyle: 'medium' })}</p></Section>
            <Section n={8} t="Incertitude résiduelle">
              <p><span className="mono">U = {num(claim.vector.uncertainty)}</span> · entropie {num(claim.shannon.entropy)} bit sur {num(claim.shannon.maxEntropy)} — confiance <span className="mono">C = {pct(claim.vector.confidence)}</span></p>
            </Section>
          </div>
          <Section n={3} t="Sources identifiées">
            {sources.length ? (
              <ul className="space-y-1">{sources.map(s => <li key={s.id} className="flex gap-2"><span className="mono text-[10px] text-muted mt-1 w-16 shrink-0">{s.hypothetical ? 'SIMULÉE' : s.type.startsWith('ref') ? 'RÉFÉRENCE' : 'TEXTE'}</span><span>{s.label}</span></li>)}</ul>
            ) : <p className="text-muted">Aucune source identifiée.</p>}
          </Section>
          <div className="grid md:grid-cols-2 gap-x-8">
            <Section n={4} t="Preuves favorables">
              <List items={claim.confrontation.favorable.map(a => `${a.title} (${num(a.weight)})`)} empty="Aucune." />
            </Section>
            <Section n={5} t="Preuves défavorables">
              <List items={claim.confrontation.contradictory.map(a => `${a.title} (${num(a.weight)})`)} empty="Aucune identifiée." />
            </Section>
            <Section n={6} t="Indépendance des sources">
              <p><span className="mono">I = {num(claim.vector.independence)}</span></p>
              <List items={claim.confrontation.dependencies} empty="Aucune dépendance détectée." />
            </Section>
            <Section n={7} t="Contradictions">
              <p><span className="mono">D = {num(claim.vector.disagreement)}</span> — part du poids informationnel orientée contre l’affirmation.</p>
            </Section>
            <Section n={9} t="Méthodes mathématiques appliquées"><List items={claim.methods} /></Section>
            <Section n={10} t="Limites de l’analyse"><List items={claim.limits} /></Section>
          </div>
          <Section n={11} t="Historique des évaluations">
            <ol className="space-y-1.5">
              {history.map(({ s, c }) => (
                <li key={s.version} className="flex flex-wrap gap-x-3 items-baseline">
                  <span className="mono text-xs text-gold">v{s.version}</span>
                  <span className="text-xs text-muted">{fmtDate(s.createdAt)}</span>
                  <span style={{ color: VERDICT[c.verdict.code].color }}>{VERDICT[c.verdict.code].short}</span>
                  <span className="mono text-xs">C {pct(c.vector.confidence)}</span>
                  <span className="text-xs text-ink/70 basis-full md:basis-auto">{s.trigger}</span>
                </li>
              ))}
            </ol>
          </Section>
          <Section n={12} t="Conditions de révision"><List items={claim.revisionConditions} /></Section>
          <p className="mt-6 pt-4 border-t border-white/10 text-[11px] text-muted">
            Verdict : <span style={{ color: v.color }}>{claim.verdict.label}</span>. {claim.verdict.explanation}
          </p>
        </section>
      </article>
    </div>
  )
}

function Field({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <dt className="mono text-[9.5px] tracking-[.2em] uppercase text-muted">{k}</dt>
      <dd className="mt-0.5">{v}</dd>
    </div>
  )
}

function Section({ n, t, children }: { n: number; t: string; children: ReactNode }) {
  return (
    <div className="py-3.5 border-b border-white/[.06] text-sm break-inside-avoid">
      <div className="flex items-center gap-2 mb-1.5">
        <span className="mono text-[10px] w-6 h-6 grid place-items-center rounded-full border border-white/15 text-gold">{String(n).padStart(2, '0')}</span>
        <h3 className="mono text-[10.5px] tracking-[.2em] uppercase text-muted">{t}</h3>
      </div>
      <div className="pl-8">{children}</div>
    </div>
  )
}

function List({ items, empty = '—' }: { items: string[]; empty?: string }) {
  if (!items.length) return <p className="text-muted">{empty}</p>
  return <ul className="space-y-1 list-none">{items.map((i, k) => <li key={k} className="flex gap-2"><span className="text-muted">·</span><span>{i}</span></li>)}</ul>
}

/** Sceau-constellation unique, généré de façon déterministe à partir de l'empreinte SHA-256. */
function Seal({ hash, color }: { hash: string; color: string }) {
  const { stars, links } = useMemo(() => {
    const seed = parseInt((hash || '9e3779b9').slice(0, 8), 16)
    const r = rng(seed)
    const stars = Array.from({ length: 9 }, () => {
      const a = r() * Math.PI * 2, d = 18 + r() * 52
      return { x: 100 + Math.cos(a) * d, y: 100 + Math.sin(a) * d, s: 1.2 + r() * 2.4 }
    })
    // chaîne du plus proche voisin
    const used = new Set([0]); const links: [number, number][] = []; let cur = 0
    while (used.size < stars.length) {
      let best = -1, bd = Infinity
      stars.forEach((s, i) => { if (used.has(i)) return; const d = (s.x - stars[cur].x) ** 2 + (s.y - stars[cur].y) ** 2; if (d < bd) { bd = d; best = i } })
      links.push([cur, best]); used.add(best); cur = best
    }
    return { stars, links }
  }, [hash])
  return (
    <svg viewBox="0 0 200 200" className="w-52 h-52" role="img" aria-label="Sceau-constellation dérivé de l'empreinte">
      <defs><path id="sealPath" d="M100,100 m-86,0 a86,86 0 1,1 172,0 a86,86 0 1,1 -172,0" /></defs>
      <circle cx="100" cy="100" r="96" fill="none" stroke={color} strokeOpacity=".5" />
      <circle cx="100" cy="100" r="78" fill="#050812" fillOpacity=".55" stroke={color} strokeOpacity=".25" strokeDasharray="1 4" />
      <text fontSize="8.5" letterSpacing="3.2" fill={color} className="mono" opacity=".85">
        <textPath href="#sealPath">VERITAS-Q · {(hash || '').slice(0, 24).toUpperCase()} · TRUTH PASSPORT ·</textPath>
      </text>
      {links.map(([a, b], i) => <line key={i} x1={stars[a].x} y1={stars[a].y} x2={stars[b].x} y2={stars[b].y} stroke="#E8EDF7" strokeOpacity=".35" strokeWidth=".8" />)}
      {stars.map((s, i) => <circle key={i} cx={s.x} cy={s.y} r={s.s} fill={i === 0 ? color : '#E8EDF7'} style={{ filter: `drop-shadow(0 0 4px ${i === 0 ? color : '#bfefff'})` }} />)}
    </svg>
  )
}
