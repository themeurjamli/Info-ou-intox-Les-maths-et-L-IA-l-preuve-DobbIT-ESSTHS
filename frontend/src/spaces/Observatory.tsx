import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import type { Demo, InvestigationSummary, Stats } from '../lib/types'
import { OUTCOME_ORDER, VERDICT, fmtDate, pct } from '../lib/theme'
import { VerdictPill } from '../components/ui'

const ENGINES = [
  { name: 'Bayes', role: 'Confiance', color: '#29C5E8' },
  { name: 'Shannon', role: 'Incertitude', color: '#8B78F5' },
  { name: 'Flou', role: 'Qualité', color: '#4FE3A6' },
  { name: 'Graphes', role: 'Provenance', color: '#E6B85C' },
  { name: 'Quantum', role: 'Hypothèses', color: '#FF8FA3' },
  { name: 'IA', role: 'Extraction', color: '#BFEFFF' },
]

const DEMO_LOOK: Record<string, { a: string; b: string; ring?: boolean }> = {
  fiable: { a: '#bff7e6', b: '#1f9c78' },
  trompeur: { a: '#ffc2cd', b: '#a3213d', ring: true },
  incertain: { a: '#d9d0ff', b: '#4b3aa8' },
  'faux-consensus': { a: '#ffe3a8', b: '#9a6a12', ring: true },
  nuance: { a: '#bfeeff', b: '#1d6f8f' },
}

const VIDEO_URL = '/InfoIntox.mp4'
const PDF_URL = '/VERITAS-Q.pdf'

/** Fait défiler jusqu'au dossier puis lance la vidéo (le clic de l'utilisateur autorise la lecture avec le son). */
function playDemoVideo(calm: boolean) {
  document.getElementById('dossier')?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' })
  const v = document.getElementById('demo-video') as HTMLVideoElement | null
  v?.play().catch(() => {})
}

function MediaDossier() {
  return (
    <section id="dossier" className="scroll-mt-10 rise" aria-label="Vidéo de démonstration et présentation">
      <div className="eyebrow mb-3">Dossier du projet</div>
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
        <h2 className="display text-5xl">VERITAS-Q en action</h2>
        <p className="text-muted max-w-md text-sm">La démonstration vidéo complète et la présentation des fonctionnalités, des méthodes et des limites, accessibles en un clic.</p>
      </div>

      <div className="grid lg:grid-cols-[1.65fr_1fr] gap-5">
        {/* Vidéo */}
        <div className="glass corners media-glow p-3 md:p-4">
          <div className="flex items-center justify-between px-1 pb-3">
            <span className="hud-label flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-gold" aria-hidden /> Démonstration vidéo
            </span>
            <a href={VIDEO_URL} download className="mono text-[10px] text-muted hover:text-cyan">Télécharger ↓</a>
          </div>
          <video
            id="demo-video"
            className="w-full aspect-video rounded-xl bg-night"
            src={`${VIDEO_URL}#t=0.5`}
            controls
            preload="metadata"
            playsInline
          >
            Votre navigateur ne lit pas cette vidéo. <a href={VIDEO_URL} download>Télécharger la vidéo</a>.
          </video>
        </div>

        {/* Présentation PDF */}
        <div className="glass corners p-6 flex flex-col">
          <span className="hud-label">Présentation · PDF</span>
          <a href={PDF_URL} target="_blank" rel="noopener" className="group relative block my-7 mx-auto w-full max-w-[300px] aspect-[16/10]" aria-label="Ouvrir la présentation PDF">
            <span className="absolute inset-0 rounded-lg border border-white/10 bg-deep rotate-[-7deg] translate-x-[-10px] transition-transform duration-500 group-hover:rotate-[-11deg]" aria-hidden />
            <span className="absolute inset-0 rounded-lg border border-white/10 bg-deep rotate-[4deg] translate-x-[8px] transition-transform duration-500 group-hover:rotate-[8deg]" aria-hidden />
            <span className="absolute inset-0 rounded-lg border border-cyan/40 bg-gradient-to-br from-deep to-night overflow-hidden flex flex-col justify-between p-4 shadow-2xl transition-transform duration-500 group-hover:-translate-y-1.5">
              <span className="holo absolute inset-0 opacity-40" aria-hidden />
              <span className="relative mono text-[9px] tracking-widest text-cyan">NUIT DE L’INFO 2026</span>
              <span className="relative">
                <span className="block display text-3xl text-gradient leading-none">VERITAS-Q</span>
                <span className="block text-[11px] text-muted mt-1.5">Fonctionnalités · méthodes · limites</span>
              </span>
            </span>
          </a>
          <h3 className="text-xl font-medium">La présentation du projet</h3>
          <p className="text-sm text-muted mt-2 leading-relaxed">L’idée, les six espaces, les mathématiques utilisées et les limites du résultat.</p>
          <div className="mt-auto pt-6 flex flex-wrap gap-3">
            <a className="btn btn-primary" href={PDF_URL} target="_blank" rel="noopener">Ouvrir <span aria-hidden>↗</span></a>
            <a className="btn btn-ghost" href={PDF_URL} download>Télécharger</a>
          </div>
        </div>
      </div>
    </section>
  )
}

export function Observatory({ refreshKey, onRunDemo, onOpen, onStart, calm, aiMode }: {
  refreshKey: number
  onRunDemo: (text: string) => void
  onOpen: (id: number) => void
  onStart: () => void
  calm: boolean
  aiMode: string
}) {
  const [demos, setDemos] = useState<Demo[]>([])
  const [stats, setStats] = useState<Stats | null>(null)
  const [recent, setRecent] = useState<InvestigationSummary[]>([])

  useEffect(() => {
    api.demos().then(setDemos).catch(() => {})
    api.stats().then(setStats).catch(() => {})
    api.list().then(l => setRecent(l.slice(0, 6))).catch(() => {})
  }, [refreshKey])

  const remove = async (id: number) => {
    await api.remove(id)
    setRecent(r => r.filter(x => x.id !== id))
    api.stats().then(setStats).catch(() => {})
  }

  return (
    <div className="space-y-20">
      {/* ------------------------------------------------ HERO */}
      <section className="grid lg:grid-cols-[1.05fr_1fr] gap-10 items-center min-h-[78vh]">
        <div className="rise">
          <div className="eyebrow mb-6">« Info ou intox ? Les maths et l’IA à l’épreuve »</div>
          <h1 className="display text-[clamp(64px,10vw,150px)] text-gradient">VERITAS-Q</h1>
          <p className="display italic text-3xl md:text-4xl mt-4 text-ink/90">Beyond information. <span className="text-gold">Towards evolving knowledge.</span></p>
          <p className="text-lg text-muted mt-6 max-w-xl leading-relaxed">
            Un laboratoire qui ne classe pas une information en vrai ou faux : il <span className="text-ink">reconstruit son univers de preuves</span>,
            mesure son incertitude, cherche à fragiliser sa propre conclusion et montre ce qui pourrait la faire changer.
          </p>
          <div className="flex flex-wrap gap-3 mt-9">
            <button className="btn btn-primary text-base" onClick={onStart}>
              Faire entrer une information <span aria-hidden>→</span>
            </button>
            <a href="#demos" className="btn btn-ghost">Voir les démonstrations</a>
          </div>
          <div className="flex flex-wrap gap-3 mt-3">
            <button className="btn btn-gold" onClick={() => playDemoVideo(calm)}>
              <span aria-hidden>▶</span> Vidéo de démonstration
            </button>
            <a className="btn btn-ghost" href={PDF_URL} target="_blank" rel="noopener">
              Présentation PDF <span aria-hidden>↗</span>
            </a>
          </div>
          <div className="flex flex-wrap gap-2 mt-8 text-xs text-muted">
            <span className="chip">Extraction : {aiMode === 'claude' ? 'IA Claude' : 'moteur heuristique'}</span>
            <span className="chip">L’IA n’est pas une preuve</span>
            <span className="chip">Chaque score est expliqué</span>
          </div>
        </div>
        <HeroPlanet calm={calm} />
      </section>

      {/* ------------------------------------------------ DOSSIER : VIDÉO + PDF */}
      <MediaDossier />


      {/* ------------------------------------------------ STATS */}
      <section className="grid grid-cols-2 lg:grid-cols-5 gap-4 rise" aria-label="Statistiques du laboratoire">
        <Stat label="Investigations" value={stats?.investigations ?? '—'} />
        <Stat label="Affirmations analysées" value={stats?.claims ?? '—'} />
        <Stat label="États datés en mémoire" value={stats?.states ?? '—'} />
        <Stat label="Incertitude moyenne" value={stats ? pct(stats.avgUncertainty) : '—'} />
        <div className="glass p-5 col-span-2 lg:col-span-1">
          <div className="hud-label mb-3">Répartition des verdicts</div>
          <div className="flex h-2.5 rounded-full overflow-hidden bg-white/5">
            {stats && OUTCOME_ORDER.map(k => {
              const total = Object.values(stats.verdicts).reduce((a, b) => a + b, 0) || 1
              return <div key={k} style={{ width: `${(stats.verdicts[k] / total) * 100}%`, background: VERDICT[k].color }} title={`${VERDICT[k].label} : ${stats.verdicts[k]}`} />
            })}
          </div>
          <div className="grid grid-cols-2 gap-x-3 gap-y-1 mt-3 text-[11px] text-muted">
            {OUTCOME_ORDER.map(k => (
              <span key={k} className="flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full" style={{ background: VERDICT[k].color }} />{VERDICT[k].short} {stats?.verdicts[k] ?? 0}</span>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------ DÉMOS */}
      <section id="demos" className="scroll-mt-10">
        <div className="eyebrow mb-3">Protocole de démonstration</div>
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <h2 className="display text-5xl">Cinq mondes, cinq épreuves</h2>
          <p className="text-muted max-w-md text-sm">Chaque cas possède un résultat attendu défini à l’avance et des références vérifiables. Cliquez pour lancer l’investigation réelle.</p>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {demos.map((d, i) => {
            const look = DEMO_LOOK[d.id] ?? { a: '#fff', b: '#29C5E8' }
            return (
              <button key={d.id} onClick={() => onRunDemo(d.text)}
                className="group glass p-5 text-left flex flex-col gap-4 hover:-translate-y-1 transition-transform duration-500 rise"
                style={{ animationDelay: `${i * 80}ms` }}>
                <svg viewBox="0 0 120 90" className="w-full h-24" aria-hidden>
                  <defs>
                    <radialGradient id={`dp-${d.id}`} cx="35%" cy="30%">
                      <stop offset="0" stopColor={look.a} />
                      <stop offset=".6" stopColor={look.b} />
                      <stop offset="1" stopColor="#05070f" />
                    </radialGradient>
                  </defs>
                  <circle cx="60" cy="45" r="26" fill={`url(#dp-${d.id})`} className="transition-transform duration-700 origin-center group-hover:scale-110" style={{ transformBox: 'fill-box' }} />
                  {look.ring && <ellipse cx="60" cy="45" rx="48" ry="9" fill="none" stroke={look.a} strokeOpacity=".6" transform="rotate(-14 60 45)" />}
                  <circle cx="102" cy="22" r="2.4" fill={look.a} className="spin-slow" />
                </svg>
                <div>
                  <div className="mono text-[10px] tracking-widest text-muted">CAS {i + 1} · {d.kind.toUpperCase()}</div>
                  <div className="font-medium text-lg mt-1">{d.title}</div>
                  <p className="text-sm text-ink/70 mt-2 line-clamp-3">« {d.text} »</p>
                </div>
                <div className="mt-auto text-[11px] text-muted border-t border-white/10 pt-3">
                  <span className="text-cyan">Attendu :</span> {d.expected}
                </div>
              </button>
            )
          })}
          {demos.length === 0 && <p className="text-muted text-sm">Les démonstrations se chargent depuis le backend…</p>}
        </div>
      </section>

      {/* ------------------------------------------------ RÉCENTES */}
      {recent.length > 0 && (
        <section>
          <div className="eyebrow mb-3">Mémoire du laboratoire</div>
          <h2 className="display text-4xl mb-6">Investigations récentes</h2>
          <div className="grid md:grid-cols-2 gap-3">
            {recent.map(r => (
              <div key={r.id} className="glass px-5 py-4 flex items-center gap-4 group">
                <button className="flex-1 text-left min-w-0" onClick={() => onOpen(r.id)}>
                  <div className="flex items-center gap-2 mb-1.5">
                    <VerdictPill code={r.verdictCode} />
                    <span className="mono text-[10px] text-muted">#{String(r.id).padStart(3, '0')} · v{r.versions} · {r.claims} affirmation{r.claims > 1 ? 's' : ''}</span>
                  </div>
                  <div className="truncate">{r.title}</div>
                  <div className="text-[11px] text-muted mt-1">{fmtDate(r.updatedAt)}</div>
                </button>
                <button onClick={() => remove(r.id)} className="opacity-0 group-hover:opacity-100 focus:opacity-100 text-muted hover:text-danger text-sm px-2" aria-label={`Supprimer l'investigation ${r.id}`}>✕</button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ------------------------------------------------ TROIS ÈRES */}
      <section>
        <div className="eyebrow mb-3">Trois perspectives sur la connaissance</div>
        <h2 className="display text-5xl mb-10">2006 · 2026 · 2046</h2>
        <div className="relative grid md:grid-cols-3 gap-5">
          <div className="hidden md:block absolute top-[34px] left-[8%] right-[8%] h-px bg-gradient-to-r from-cyan/0 via-cyan/50 to-gold/60" />
          {[
            { y: '2006', t: 'Les fondations mathématiques', d: 'Bayes, Shannon, logique floue, graphes, statistiques : des outils puissants, mais isolés les uns des autres.', c: '#29C5E8' },
            { y: '2026', t: 'La surabondance informationnelle', d: 'Deepfakes, hallucinations, viralité artificielle, faux consensus : il manque une représentation structurée et évolutive.', c: '#8B78F5' },
            { y: '2046', t: 'Une intelligence qui se remet en question', d: 'Suivre une information, confronter les preuves, mesurer l’incertitude, expliquer pourquoi une conclusion a évolué.', c: '#E6B85C' },
          ].map((e, i) => (
            <div key={e.y} className="relative rise" style={{ animationDelay: `${i * 120}ms` }}>
              <div className="w-[68px] h-[68px] rounded-full grid place-items-center mono text-sm mb-5 relative z-10 bg-night"
                style={{ border: `1px solid ${e.c}`, boxShadow: `0 0 30px -4px ${e.c}`, color: e.c }}>{e.y}</div>
              <h3 className="text-xl font-medium mb-2">{e.t}</h3>
              <p className="text-muted text-sm leading-relaxed">{e.d}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="text-center py-10 border-t border-white/5">
        <p className="display italic text-2xl text-ink/80">« The universe does not give us the truth. It gives us evidence to understand it. »</p>
        <p className="text-xs text-muted mt-4 mono tracking-widest">VERITAS-Q · LES MATHÉMATIQUES MESURENT · L’IA INTERPRÈTE · LES GRAPHES RELIENT · LA CONFRONTATION QUESTIONNE</p>
      </footer>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="glass p-5">
      <div className="hud-label">{label}</div>
      <div className="display text-5xl mt-2 text-gradient">{value}</div>
    </div>
  )
}

/** Planète-titre : anneau porteur de texte, six lunes = six moteurs. */
function HeroPlanet({ calm }: { calm: boolean }) {
  return (
    <div className="relative aspect-square w-full max-w-[600px] mx-auto rise" style={{ animationDelay: '150ms' }}>
      <svg viewBox="0 0 600 600" className="w-full h-full overflow-visible" role="img" aria-label="Planète VERITAS-Q entourée des six moteurs">
        <defs>
          <radialGradient id="hp" cx="38%" cy="32%" r="70%">
            <stop offset="0" stopColor="#e9fbff" />
            <stop offset=".22" stopColor="#7fe1f5" />
            <stop offset=".55" stopColor="#2a5fd0" />
            <stop offset=".85" stopColor="#24124f" />
            <stop offset="1" stopColor="#080D1B" />
          </radialGradient>
          <radialGradient id="atmo" cx="50%" cy="50%" r="50%">
            <stop offset=".72" stopColor="#29C5E8" stopOpacity="0" />
            <stop offset=".8" stopColor="#29C5E8" stopOpacity=".35" />
            <stop offset="1" stopColor="#8B78F5" stopOpacity="0" />
          </radialGradient>
          <clipPath id="pc"><circle cx="300" cy="300" r="128" /></clipPath>
          <path id="ringText" d="M300,300 m-232,0 a232,232 0 1,1 464,0 a232,232 0 1,1 -464,0" />
        </defs>

        <circle cx="300" cy="300" r="180" fill="url(#atmo)" />
        {/* anneau arrière */}
        <ellipse cx="300" cy="300" rx="250" ry="58" fill="none" stroke="#E6B85C" strokeOpacity=".35" strokeWidth="1" transform="rotate(-18 300 300)" />
        <circle cx="300" cy="300" r="128" fill="url(#hp)" />
        <g clipPath="url(#pc)" opacity=".35">
          {[-60, -25, 10, 45, 80].map((y, i) => (
            <path key={i} d={`M150 ${300 + y} Q300 ${300 + y - 22} 450 ${300 + y}`} stroke="#bfefff" strokeWidth={i % 2 ? 1 : 2.5} fill="none" opacity={.4 + (i % 3) * .2} />
          ))}
        </g>
        {/* anneau avant */}
        <path d="M 62 377 A 250 58 -18 0 0 538 223" fill="none" stroke="#E6B85C" strokeWidth="2.2" transform="rotate(0)" opacity=".9" />
        <path d="M 75 388 A 262 64 -18 0 0 548 228" fill="none" stroke="#E6B85C" strokeWidth=".8" opacity=".5" />

        {/* texte orbital */}
        <g className={calm ? '' : 'spin-slow'} style={{ transformOrigin: '300px 300px' }}>
          <text className="mono" fontSize="12.5" letterSpacing="6" fill="#8C97B5">
            <textPath href="#ringText">BEYOND INFORMATION · TOWARDS EVOLVING KNOWLEDGE · ÉVALUER · CONFRONTER · RÉVISER · COMPRENDRE ·</textPath>
          </text>
        </g>

        {/* six lunes-moteurs */}
        <g className={calm ? '' : 'spin-rev'} style={{ transformOrigin: '300px 300px' }}>
          {ENGINES.map((e, i) => {
            const a = (i / ENGINES.length) * Math.PI * 2 - Math.PI / 2
            const x = 300 + Math.cos(a) * 285
            const y = 300 + Math.sin(a) * 285
            return (
              <g key={e.name} transform={`translate(${x} ${y})`}>
                <circle r="7" fill={e.color} style={{ filter: `drop-shadow(0 0 8px ${e.color})` }} />
                <g className={calm ? '' : 'spin-slow'} style={{ transformOrigin: '0 0', animationDuration: '90s', animationDirection: 'normal' }}>
                  <text y="-14" textAnchor="middle" fontSize="13" fill="#E8EDF7" fontWeight="500">{e.name}</text>
                  <text y="24" textAnchor="middle" fontSize="10" fill="#8C97B5" className="mono">{e.role}</text>
                </g>
              </g>
            )
          })}
        </g>
        <circle cx="300" cy="300" r="285" fill="none" stroke="#29C5E8" strokeOpacity=".12" strokeDasharray="2 8" />
      </svg>
    </div>
  )
}
