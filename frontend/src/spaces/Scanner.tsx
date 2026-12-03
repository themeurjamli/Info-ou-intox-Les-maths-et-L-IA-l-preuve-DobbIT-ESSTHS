import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { api } from '../lib/api'
import type { Cue, ScanResult } from '../lib/types'
import { CUE_STYLE, cueColor } from '../lib/theme'
import { Panel, SpaceHeader } from '../components/ui'

const MAX = 6000

const SAMPLES = [
  'Selon une étude publiée dans Nature (2023), la méthode réduit la consommation d’eau de 40 % chez les agriculteurs testés, dans des conditions arides.',
  'INCROYABLE !!! Des experts révèlent que ce fruit miracle élimine toujours le cholestérol. On vous cache la vérité.',
  'La Grande Muraille de Chine est visible depuis l’espace à l’œil nu.',
  'Les antibiotiques soignent la grippe en deux jours.',
]

/** Découpe le texte en segments surlignés (premier indice gagnant en cas de chevauchement). */
function segments(text: string, cues: Cue[], hidden: Set<string>) {
  const sorted = cues.filter(c => !hidden.has(c.kind)).sort((a, b) => a.start - b.start)
  const out: { t: string; cue?: Cue }[] = []
  let pos = 0
  for (const c of sorted) {
    if (c.start < pos || c.end > text.length) continue
    if (c.start > pos) out.push({ t: text.slice(pos, c.start) })
    out.push({ t: text.slice(c.start, c.end), cue: c })
    pos = c.end
  }
  out.push({ t: text.slice(pos) + '\n' })
  return out
}

export function Scanner({ draft, setDraft, onInvestigate, busy }: {
  draft: string
  setDraft: (s: string) => void
  onInvestigate: (text: string) => void
  busy: boolean
}) {
  const [scan, setScan] = useState<ScanResult | null>(null)
  const [hidden, setHidden] = useState<Set<string>>(new Set())
  const [focusKind, setFocusKind] = useState<string | null>(null)
  const taRef = useRef<HTMLTextAreaElement>(null)

  // Analyse linguistique en direct (debounce)
  useEffect(() => {
    const ctrl = new AbortController()
    const id = setTimeout(() => {
      if (!draft.trim()) { setScan(null); return }
      api.scan(draft, ctrl.signal).then(setScan).catch(() => {})
    }, 280)
    return () => { clearTimeout(id); ctrl.abort() }
  }, [draft])

  // Hauteur automatique : la couche de surlignage reste alignée
  useLayoutEffect(() => {
    const ta = taRef.current
    if (!ta) return
    ta.style.height = 'auto'
    ta.style.height = `${Math.max(230, ta.scrollHeight)}px`
  }, [draft])

  const cues = scan?.cues ?? []
  const segs = useMemo(() => segments(draft, cues, hidden), [draft, cues, hidden])
  const counts = useMemo(() => {
    const m = new Map<string, number>()
    cues.forEach(c => m.set(c.kind, (m.get(c.kind) ?? 0) + 1))
    return m
  }, [cues])

  const toggle = (k: string) => setHidden(h => {
    const n = new Set(h)
    if (n.has(k)) n.delete(k); else n.add(k)
    return n
  })

  const canRun = draft.trim().length >= 8 && draft.length <= MAX && !busy

  return (
    <div>
      <SpaceHeader n="02" kicker="The Scanner · spectrographe linguistique" title={<>Faire entrer une <em className="text-cyan">information</em></>}>
        <span className="chip">{scan?.words ?? 0} mots</span>
        <span className="chip">{scan?.sentences ?? 0} phrases</span>
        <span className="chip" style={{ color: cues.length ? '#29C5E8' : undefined }}>{cues.length} indices</span>
      </SpaceHeader>

      <div className="grid xl:grid-cols-[1fr_340px] gap-6">
        <div className="space-y-5">
          <section className="glass corners overflow-hidden rise">
            <div className="flex items-center justify-between px-6 pt-4">
              <span className="hud-label">Chambre d’analyse</span>
              <span className={`mono text-[11px] ${draft.length > MAX ? 'text-danger' : 'text-muted'}`}>{draft.length} / {MAX}</span>
            </div>
            <div className="scan-wrap">
              {!draft && <div className="scan-beam" aria-hidden />}
              <div className="scan-layer" aria-hidden>
                {segs.map((s, i) => s.cue
                  ? <mark key={i} style={{ ['--c' as string]: cueColor(s.cue.kind), opacity: focusKind && focusKind !== s.cue.kind ? .25 : 1 }}>{s.t}</mark>
                  : <span key={i}>{s.t}</span>)}
              </div>
              <textarea ref={taRef} value={draft} onChange={e => setDraft(e.target.value)} spellCheck={false}
                className="scan-input" aria-label="Texte à analyser"
                placeholder="Collez une affirmation, un post, un extrait d’article… Les indices linguistiques s’illuminent en temps réel."
                onKeyDown={e => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && canRun) onInvestigate(draft.trim()) }} />
            </div>

            {/* Spectre d'absorption : position de chaque indice dans le texte */}
            <div className="px-6 pb-5">
              <div className="flex justify-between items-center mb-2">
                <span className="hud-label">Spectre du texte</span>
                <span className="text-[11px] text-muted">chaque raie = un indice, à sa position dans le texte</span>
              </div>
              <div className="relative h-10 rounded-lg overflow-hidden"
                style={{ background: 'linear-gradient(90deg, #0b1630, #131a3e 40%, #1b1440 70%, #0b1630)' }}>
                {draft.length > 0 && cues.filter(c => !hidden.has(c.kind)).map((c, i) => (
                  <span key={i} title={`${c.label} : « ${c.match} »`}
                    className="absolute top-0 bottom-0 transition-all duration-500"
                    style={{
                      left: `${(c.start / draft.length) * 100}%`,
                      width: `max(2px, ${((c.end - c.start) / draft.length) * 100}%)`,
                      background: cueColor(c.kind),
                      boxShadow: `0 0 10px ${cueColor(c.kind)}`,
                      opacity: focusKind && focusKind !== c.kind ? .15 : .9,
                    }} />
                ))}
                {!draft && <span className="absolute inset-0 grid place-items-center text-[11px] text-muted mono tracking-widest">EN ATTENTE DE SIGNAL</span>}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-t border-white/5 bg-white/[.015]">
              <p className="text-xs text-muted max-w-md">
                Ces indices décrivent la <span className="text-ink">formulation</span>, pas la vérité : un texte bien écrit peut être faux, un texte mal écrit peut être vrai.
              </p>
              <button className="btn btn-primary" disabled={!canRun} onClick={() => onInvestigate(draft.trim())}>
                Lancer l’investigation <span className="mono text-[10px] opacity-70">Ctrl ↵</span>
              </button>
            </div>
          </section>

          <div className="rise" style={{ animationDelay: '120ms' }}>
            <div className="hud-label mb-3">Échantillons d’entraînement</div>
            <div className="flex flex-wrap gap-2">
              {SAMPLES.map(s => (
                <button key={s} onClick={() => setDraft(s)} className="chip hover:border-cyan/60 hover:text-cyan transition-colors max-w-full">
                  <span className="truncate max-w-[420px]">{s}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <aside className="space-y-5">
          <Panel title="Filtres spectraux" sub="Survolez pour isoler, cliquez pour masquer.">
            <ul className="space-y-1.5">
              {Object.entries(CUE_STYLE).map(([k, s]) => {
                const n = counts.get(k) ?? 0
                const off = hidden.has(k)
                return (
                  <li key={k}>
                    <button onClick={() => toggle(k)} onMouseEnter={() => setFocusKind(k)} onMouseLeave={() => setFocusKind(null)}
                      aria-pressed={!off}
                      className="w-full flex items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-white/5 text-left"
                      style={{ opacity: off ? .4 : n ? 1 : .55 }}>
                      <span className="w-6 h-1 rounded-full" style={{ background: s.color, boxShadow: n ? `0 0 10px ${s.color}` : 'none' }} />
                      <span className="text-sm flex-1">{s.name}</span>
                      <span className="mono text-xs" style={{ color: n ? s.color : undefined }}>{n}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </Panel>

          {cues.length > 0 && (
            <Panel title="Lecture des indices">
              <ul className="space-y-3 max-h-[360px] overflow-y-auto pr-1">
                {cues.slice(0, 14).map((c, i) => (
                  <li key={i} className="text-sm border-l-2 pl-3" style={{ borderColor: cueColor(c.kind) }}>
                    <div className="flex justify-between gap-2">
                      <span className="font-medium" style={{ color: cueColor(c.kind) }}>{c.label}</span>
                      <span className="mono text-[11px] text-muted" title="Rapport de vraisemblance">LR {c.lr.toFixed(2)}</span>
                    </div>
                    <div className="text-ink/80">« {c.match} »</div>
                    <div className="text-xs text-muted mt-0.5">{c.explanation}</div>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </aside>
      </div>
    </div>
  )
}
