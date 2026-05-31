import { create } from 'zustand'
import type { SimParams, FieldPoint, Particle } from '@/utils/physics'
import type { DrawOptions } from '@/utils/renderer'
import {
  computeElectromagneticField,
  solveVelocityField,
  computeMeniscusProfile,
  computeMetrics,
  initializeParticles,
  updateParticles,
} from '@/utils/physics'

interface SimulationState {
  params: SimParams
  field: FieldPoint[][]
  meniscus: number[]
  particles: Particle[]
  metrics: {
    maxVelocity: number
    maxLorentzForce: number
    meniscusHeightDiff: number
    stirringPower: number
  }
  time: number
  isRunning: boolean
  viewMode: 'top' | 'side'
  drawOptions: DrawOptions

  setParams: (params: Partial<SimParams>) => void
  toggleRunning: () => void
  setViewMode: (mode: 'top' | 'side') => void
  setDrawOptions: (options: Partial<DrawOptions>) => void
  step: () => void
  reset: () => void
  loadSnapshot: (data: { params: SimParams; field: FieldPoint[][]; meniscus: number[] }) => void
}

const defaultParams: SimParams = {
  current: 200,
  frequency: 3,
  mode: 'rotary',
  castingSpeed: 1.2,
}

const initialField = solveVelocityField(
  computeElectromagneticField(defaultParams),
  defaultParams,
  12
)
const initialMeniscus = computeMeniscusProfile(initialField, defaultParams, 0)
const initialMetrics = computeMetrics(initialField, initialMeniscus)

export const useSimulationStore = create<SimulationState>((set, get) => ({
  params: defaultParams,
  field: initialField,
  meniscus: initialMeniscus,
  particles: initializeParticles(300),
  metrics: initialMetrics,
  time: 0,
  isRunning: true,
  viewMode: 'side',
  drawOptions: {
    viewMode: 'side',
    showVectors: false,
    showMeniscus: true,
    showParticles: true,
    showLorentz: true
  },

  setParams: (newParams) => {
    const params = { ...get().params, ...newParams }
    const emField = computeElectromagneticField(params)
    const field = solveVelocityField(emField, params, 12)
    const meniscus = computeMeniscusProfile(field, params, get().time)
    const metrics = computeMetrics(field, meniscus)
    set({ params, field, meniscus, metrics })
  },

  toggleRunning: () => set(s => ({ isRunning: !s.isRunning })),

  setViewMode: (viewMode) => set({ viewMode, drawOptions: { ...get().drawOptions, viewMode } }),

  setDrawOptions: (options) => set(s => ({ drawOptions: { ...s.drawOptions, ...options } })),

  step: () => {
    const { field, params, time, particles } = get()
    const newTime = time + 0.016
    const meniscus = computeMeniscusProfile(field, params, newTime)
    const newParticles = updateParticles(particles, field, params)
    set({ time: newTime, meniscus, particles: newParticles })
  },

  reset: () => {
    const params = defaultParams
    const emField = computeElectromagneticField(params)
    const field = solveVelocityField(emField, params, 12)
    const meniscus = computeMeniscusProfile(field, params, 0)
    const metrics = computeMetrics(field, meniscus)
    set({
      params,
      field,
      meniscus,
      metrics,
      particles: initializeParticles(300),
      time: 0,
      isRunning: true,
    })
  },

  loadSnapshot: (data) => {
    const emField = computeElectromagneticField(data.params)
    const baseField = solveVelocityField(emField, data.params, 12)

    const hasCompleteField = data.field.length > 0 &&
      data.field[0].length > 0 &&
      data.field[0][0].fx !== undefined &&
      data.field[0][0].forceMag !== undefined

    let mergedField = baseField
    if (hasCompleteField) {
      mergedField = data.field.map((row, j) =>
        row.map((p, i) => {
          const base = baseField[j]?.[i]
          return {
            x: p.x ?? base?.x ?? 0,
            y: p.y ?? base?.y ?? 0,
            fx: p.fx ?? base?.fx ?? 0,
            fy: p.fy ?? base?.fy ?? 0,
            forceMag: p.forceMag ?? base?.forceMag ?? 0,
            vx: p.vx ?? base?.vx ?? 0,
            vy: p.vy ?? base?.vy ?? 0,
            speed: p.speed ?? Math.sqrt((p.vx ?? 0) ** 2 + (p.vy ?? 0) ** 2),
            B: (p as any).B ?? base?.B ?? 0,
            skinDepth: (p as any).skinDepth ?? base?.skinDepth ?? 0,
            turbKinEnergy: (p as any).turbKinEnergy ?? base?.turbKinEnergy ?? 0,
            turbDissipation: (p as any).turbDissipation ?? base?.turbDissipation ?? 0,
          }
        })
      )
    } else {
      mergedField = baseField.map((row, j) =>
        row.map((base, i) => {
          const p = data.field[j]?.[i]
          return {
            ...base,
            vx: p?.vx ?? base.vx,
            vy: p?.vy ?? base.vy,
            speed: p?.speed ?? Math.sqrt((p?.vx ?? base.vx) ** 2 + (p?.vy ?? base.vy) ** 2),
          }
        })
      )
    }

    const metrics = computeMetrics(mergedField, data.meniscus)
    set({
      params: data.params,
      field: mergedField,
      meniscus: data.meniscus,
      metrics,
      particles: initializeParticles(300),
      time: 0,
    })
  },
}))
