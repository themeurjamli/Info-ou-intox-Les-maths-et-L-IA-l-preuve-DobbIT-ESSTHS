import { useCallback, useEffect, useMemo, useState } from 'react'
import { api } from './lib/api'
import type { InvestigationDetail, SpaceId } from './lib/types'
import { Starfield } from './components/Starfield'
import { OrbitalNav, SPACES } from './components/OrbitalNav'
import { LaunchSequence } from './components/LaunchSequence'
import { EmptyState } from './components/ui'
import { Observatory } from './spaces/Observatory'
import { Scanner } from './spaces/Scanner'
import { Galaxy } from './spaces/Galaxy'
import { MathCore } from './spaces/MathCore'
import { TimeDimension } from './spaces/TimeDimension'
import { Passport } from './spaces/Passport'

const readHash = (): SpaceId => {
  const h = window.location.hash.replace('#/', '') as SpaceId
  return SPACES.some(s => s.id === h) ? h : 'observatory'
}

export default function App() {
  const [space, setSpace] = useState<SpaceId>(readHash)
  const [calm, setCalm] = useState(() => localStorage.getItem('vq-calm') === '1')
  const [online, setOnline] = useState<boolean | null>(null)
  const [aiMode, setAiMode] = useState('heuristique')
  const [draft, setDraft] = useState('')
  const [detail, setDetail] = useState<InvestigationDetail | null>(null)
  const [stateIdx, setStateIdx] = useState(0)
  const [claimId, setClaimId] = useState('c1')
  const [launch, setLaunch] = useState<{ text: string; done: boolean; error: string | null } | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)

  // Navigation par hash (#/galaxy ...)
  useEffect(() => {
    const onHash = () => setSpace(readHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  const go = useCallback((s: SpaceId) => {
    window.location.hash = `#/${s}`
    setSpace(s)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [])

  useEffect(() => { localStorage.setItem('vq-calm', calm ? '1' : '0') }, [calm])

  // Santé du backend
  useEffect(() => {
    let alive = true
    const ping = () => api.health()
      .then(h => { if (alive) { setOnline(true); setAiMode(h.aiMode) } })
      .catch(() => alive && setOnline(false))
    ping()
    const id = setInterval(ping, 15000)
    return () => { alive = false; clearInterval(id) }
  }, [])

  const state = detail ? detail.states[Math.min(stateIdx, detail.states.length - 1)] : null
  const latest = detail ? detail.states[detail.states.length - 1] : null
  const claim = useMemo(() => state?.claims.find(c => c.id === claimId) ?? state?.claims[0] ?? null, [state, claimId])

  const loadInvestigation = useCallback(async (id: number, target?: SpaceId) => {
    const d = await api.detail(id)
    setDetail(d)
    setStateIdx(d.states.length - 1)
    setClaimId(d.states[d.states.length - 1]?.claims[0]?.id ?? 'c1')
    if (target) go(target)
  }, [go])

  const investigate = useCallback(async (text: string) => {
    setDraft(text)
    setLaunch({ text, done: false, error: null })
    const t0 = performance.now()
    try {
      const r = await api.investigate(text)
      const d = await api.detail(r.investigationId)
      const wait = Math.max(0, (calm ? 600 : 2600) - (performance.now() - t0))
      setLaunch(l => l && { ...l, done: true })
      setTimeout(() => {
        setDetail(d)
        setStateIdx(d.states.length - 1)
        setClaimId(r.claims[0]?.id ?? 'c1')
        setLaunch(null)
        setRefreshKey(k => k + 1)
        go('galaxy')
      }, wait + (calm ? 200 : 900))
    } catch (e) {
      setLaunch(l => l && { ...l, error: e instanceof Error ? e.message : String(e) })
    }
  }, [calm, go])

  const addEvidence = useCallback(async (body: { claimId: string; kind: string; label: string; dependsOn?: string | null }) => {
    if (!detail) return
    await api.addEvidence(detail.id, body)
    const d = await api.detail(detail.id)
    setDetail(d)
    setStateIdx(d.states.length - 1)
    setRefreshKey(k => k + 1)
  }, [detail])

  const needsInvestigation = !state && ['galaxy', 'math', 'time', 'passport'].includes(space)

  return (
    <div className={calm ? 'calm' : ''}>
      <Starfield calm={calm} energy={launch && !launch.error ? (launch.done ? 1 : .35) : 0} />
      <OrbitalNav space={space} onChange={go} hasInvestigation={!!state} calm={calm}
        onToggleCalm={() => setCalm(c => !c)} online={online} aiMode={aiMode} />

      <main className="md:pl-[92px] pb-24 md:pb-10 min-h-full">
        <div className="mx-auto max-w-[1380px] px-5 md:px-10 pt-8 md:pt-12" key={space}>
          {online === false && (
            <div className="no-print mb-6 rounded-2xl border border-danger/40 bg-danger/10 px-5 py-3 text-sm">
              Le backend VERITAS-Q ne répond pas sur <span className="mono">/api</span>. Lancez <span className="mono">docker compose up</span> ou le serveur Spring Boot (port 8081).
            </div>
          )}

          {space === 'observatory' && (
            <Observatory refreshKey={refreshKey} onRunDemo={investigate} onOpen={id => loadInvestigation(id, 'galaxy')}
              onStart={() => go('scanner')} calm={calm} aiMode={aiMode} />
          )}
          {space === 'scanner' && <Scanner draft={draft} setDraft={setDraft} onInvestigate={investigate} busy={!!launch} />}

          {needsInvestigation && (
            <EmptyState title="Aucun univers à explorer"
              text="Introduisez une information dans le Scanner ou lancez une démonstration depuis l'Observatoire : son univers de preuves apparaîtra ici."
              action={<button className="btn btn-primary" onClick={() => go('scanner')}>Ouvrir le Scanner</button>} />
          )}

          {state && claim && detail && latest && (
            <>
              {space === 'galaxy' && <Galaxy state={state} claim={claim} onSelectClaim={setClaimId} calm={calm} go={go} />}
              {space === 'math' && <MathCore state={state} claim={claim} onSelectClaim={setClaimId} />}
              {space === 'time' && (
                <TimeDimension detail={detail} stateIdx={Math.min(stateIdx, detail.states.length - 1)} setStateIdx={setStateIdx}
                  claimId={claim.id} onSelectClaim={setClaimId} onAddEvidence={addEvidence} />
              )}
              {space === 'passport' && <Passport detail={detail} state={state} claim={claim} onSelectClaim={setClaimId} />}
            </>
          )}
        </div>
      </main>

      {launch && <LaunchSequence text={launch.text} done={launch.done} error={launch.error} calm={calm}
        onClose={() => { setLaunch(null); go('scanner') }} />}
    </div>
  )
}
