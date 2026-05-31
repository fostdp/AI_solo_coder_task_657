import { useRef, useEffect, useCallback } from 'react'
import { useSimulationStore } from '@/store/simulationStore'
import { drawSimulation, drawColorLegend } from '@/utils/renderer'

export default function SimulationCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const animRef = useRef<number>(0)
  const field = useSimulationStore(s => s.field)
  const meniscus = useSimulationStore(s => s.meniscus)
  const particles = useSimulationStore(s => s.particles)
  const drawOptions = useSimulationStore(s => s.drawOptions)
  const time = useSimulationStore(s => s.time)
  const isRunning = useSimulationStore(s => s.isRunning)
  const step = useSimulationStore(s => s.step)

  const render = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const rect = canvas.getBoundingClientRect()
    const dpr = window.devicePixelRatio || 1
    const w = rect.width * dpr
    const h = rect.height * dpr

    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
    }

    ctx.save()
    ctx.scale(dpr, dpr)

    drawSimulation(ctx, rect.width, rect.height, field, meniscus, particles, time, drawOptions)

    drawColorLegend(ctx, rect.width - 60, rect.height - 160, 14, 120)

    ctx.restore()
  }, [field, meniscus, particles, drawOptions, time])

  useEffect(() => {
    if (isRunning) {
      const loop = () => {
        step()
        render()
        animRef.current = requestAnimationFrame(loop)
      }
      animRef.current = requestAnimationFrame(loop)
    } else {
      render()
    }
    return () => cancelAnimationFrame(animRef.current)
  }, [isRunning, step, render])

  useEffect(() => {
    const handleResize = () => render()
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [render])

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-full rounded-lg"
      style={{ background: '#060810' }}
    />
  )
}
