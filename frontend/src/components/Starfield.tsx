import { useEffect, useRef } from 'react'

interface Star { x: number; y: number; z: number; r: number; tw: number; hue: number }

/**
 * Champ d'étoiles en canvas : trois profondeurs, parallaxe au curseur, scintillement,
 * étoiles filantes rares. Le paramètre `energy` (0..1) accélère la dérive (lancement d'une investigation).
 */
export function Starfield({ calm, energy = 0 }: { calm: boolean; energy?: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const energyRef = useRef(energy)
  energyRef.current = energy

  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')!
    let w = 0, h = 0, raf = 0
    let mx = 0, my = 0, px = 0, py = 0
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    let stars: Star[] = []
    let shooting: { x: number; y: number; vx: number; vy: number; life: number } | null = null

    const resize = () => {
      w = window.innerWidth; h = window.innerHeight
      canvas.width = w * dpr; canvas.height = h * dpr
      canvas.style.width = `${w}px`; canvas.style.height = `${h}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const count = Math.round((w * h) / 2600)
      stars = Array.from({ length: count }, () => ({
        x: Math.random() * w, y: Math.random() * h,
        z: Math.random() < .7 ? .25 : Math.random() < .7 ? .6 : 1,
        r: Math.random() * 1.2 + .2,
        tw: Math.random() * Math.PI * 2,
        hue: Math.random() < .12 ? 45 : Math.random() < .3 ? 260 : 195,
      }))
    }
    const onMove = (e: PointerEvent) => { mx = e.clientX / w - .5; my = e.clientY / h - .5 }

    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h)
      px += (mx - px) * .04; py += (my - py) * .04
      const e = energyRef.current
      for (const s of stars) {
        if (!calm) {
          s.x -= (0.02 + e * 6) * s.z
          if (s.x < -5) { s.x = w + 5; s.y = Math.random() * h }
        }
        const ox = calm ? 0 : -px * 40 * s.z
        const oy = calm ? 0 : -py * 40 * s.z
        const a = calm ? .7 : .45 + .55 * Math.abs(Math.sin(t * .0012 * (s.z + .3) + s.tw))
        ctx.beginPath()
        ctx.fillStyle = `hsla(${s.hue}, 90%, ${s.hue === 195 ? 85 : 78}%, ${a * (s.z * .8 + .2)})`
        if (e > .05 && !calm) {
          ctx.fillRect(s.x + ox, s.y + oy, Math.max(1, e * 40 * s.z), s.r * s.z * 1.4)
        } else {
          ctx.arc(s.x + ox, s.y + oy, s.r * (s.z * .9 + .3), 0, Math.PI * 2)
          ctx.fill()
        }
      }
      if (!calm) {
        if (!shooting && Math.random() < .0025) {
          shooting = { x: Math.random() * w * .8 + w * .2, y: Math.random() * h * .4, vx: -9, vy: 4, life: 1 }
        }
        if (shooting) {
          const g = ctx.createLinearGradient(shooting.x, shooting.y, shooting.x - shooting.vx * 12, shooting.y - shooting.vy * 12)
          g.addColorStop(0, `rgba(220,245,255,${shooting.life})`)
          g.addColorStop(1, 'rgba(41,197,232,0)')
          ctx.strokeStyle = g; ctx.lineWidth = 1.4
          ctx.beginPath(); ctx.moveTo(shooting.x, shooting.y)
          ctx.lineTo(shooting.x - shooting.vx * 12, shooting.y - shooting.vy * 12); ctx.stroke()
          shooting.x += shooting.vx; shooting.y += shooting.vy; shooting.life -= .012
          if (shooting.life <= 0) shooting = null
        }
      }
      raf = requestAnimationFrame(draw)
    }
    resize()
    window.addEventListener('resize', resize)
    window.addEventListener('pointermove', onMove)
    raf = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', onMove)
    }
  }, [calm])

  return <canvas ref={ref} className="fixed inset-0 -z-10 pointer-events-none" aria-hidden />
}
