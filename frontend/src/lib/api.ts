import type {
  AnalysisResult, Demo, InvestigationDetail, InvestigationSummary, ScanResult, Stats,
} from './types'

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  })
  if (!res.ok) {
    let message = `Erreur ${res.status}`
    try {
      const body = await res.json()
      if (body?.message) message = body.message
      else if (body?.error) message = `${body.error} (${res.status})`
    } catch { /* corps non JSON */ }
    throw new Error(message)
  }
  if (res.status === 204) return undefined as T
  return res.json() as Promise<T>
}

export const api = {
  health: () => request<{ status: string; aiMode: string }>('/health'),
  scan: (text: string, signal?: AbortSignal) =>
    request<ScanResult>('/scan', { method: 'POST', body: JSON.stringify({ text }), signal }),
  investigate: (text: string) =>
    request<AnalysisResult>('/investigations', { method: 'POST', body: JSON.stringify({ text }) }),
  list: () => request<InvestigationSummary[]>('/investigations'),
  detail: (id: number) => request<InvestigationDetail>(`/investigations/${id}`),
  addEvidence: (id: number, body: { claimId: string; kind: string; label: string; dependsOn?: string | null }) =>
    request<AnalysisResult>(`/investigations/${id}/evidence`, { method: 'POST', body: JSON.stringify(body) }),
  remove: (id: number) => request<void>(`/investigations/${id}`, { method: 'DELETE' }),
  stats: () => request<Stats>('/stats'),
  demos: () => request<Demo[]>('/demos'),
}
