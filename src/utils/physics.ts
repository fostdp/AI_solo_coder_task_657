export interface SimParams {
  current: number
  frequency: number
  mode: 'rotary' | 'linear'
  castingSpeed: number
}

export interface FieldPoint {
  x: number
  y: number
  vx: number
  vy: number
  fx: number
  fy: number
  speed: number
  forceMag: number
  B: number
  skinDepth: number
  turbKinEnergy: number
  turbDissipation: number
}

export interface MHDSolution {
  velocityField: FieldPoint[][]
  meniscusProfile: number[]
  metrics: {
    maxVelocity: number
    maxLorentzForce: number
    meniscusHeightDiff: number
    stirringPower: number
    avgSkinDepth: number
    maxTurbKinEnergy: number
  }
}

export interface Particle {
  x: number
  y: number
  age: number
  maxAge: number
  trail: { x: number; y: number }[]
}

export interface EMFieldResult {
  B: number
  lorentzForce: { x: number; y: number }
  skinDepth: number
}

export interface TurbulenceResult {
  nu_t: number
  k: number
  epsilon: number
}

const GRID_COLS = 24
const GRID_ROWS = 32
const MOLD_RADIUS = 0.07
const MOLD_HEIGHT = 0.8
const STEEL_DENSITY = 7000
const STEEL_CONDUCTIVITY = 7.14e5
const GRAVITY = 9.81
const NU_LAMINAR = 0.8e-6
const MU_0 = 4 * Math.PI * 1e-7
const CRITICAL_CURRENT = 30
const REFERENCE_CURRENT = 200
const COIL_TURNS = 120
const C_mu = 0.09
const SIGMA_K = 1.0
const SIGMA_E = 1.3
const C_1_E = 1.44
const C_2_E = 1.92

export function computeSkinDepth(frequency: number): number {
  const omega = 2 * Math.PI * frequency
  return Math.sqrt(2 / (MU_0 * STEEL_CONDUCTIVITY * omega))
}

export function computeMagneticField(
  current: number,
  frequency: number,
  wallDist: number,
  yNorm: number
): EMFieldResult {
  const I = current
  const f = frequency
  const omega = 2 * Math.PI * f
  const B0 = (MU_0 * COIL_TURNS * I) / (2 * Math.PI * MOLD_RADIUS)

  const skinDepth = computeSkinDepth(frequency)
  const skinEff = Math.max(skinDepth, 0.003)
  const freqScaling = 1 / (1 + 0.15 * Math.max(0, f - 3))
  const dynamicResponse = (f / 4) * Math.exp(-Math.pow((f - 4) / 4, 2))
  const freqFactor = freqScaling * dynamicResponse

  const geometricDecay = wallDist > 0 ? 1 - Math.exp(-wallDist / (MOLD_RADIUS * 0.3)) : 0
  const skinFactor = wallDist > 0 ? Math.exp(-wallDist / skinEff) : 0
  const decayFactor = geometricDecay * skinFactor
  const heightFactor = 1 - 0.3 * Math.abs(yNorm - 0.5)
  const B = B0 * decayFactor * heightFactor * freqFactor

  return {
    B,
    lorentzForce: { x: 0, y: 0 },
    skinDepth
  }
}

export function computeLorentzForce(
  B: number,
  frequency: number,
  mode: 'rotary' | 'linear',
  theta: number,
  yNorm: number,
  decayFactor: number
): { x: number; y: number } {
  const omega = 2 * Math.PI * frequency
  let fx = 0
  let fy = 0

  if (mode === 'rotary') {
    const Frot = STEEL_CONDUCTIVITY * B * B * omega * MOLD_RADIUS / 2
    fx = -Frot * Math.sin(theta) * decayFactor
    fy = Frot * Math.cos(theta) * decayFactor
  } else {
    const Flin = STEEL_CONDUCTIVITY * B * B * omega / 2
    fx = 0
    fy = Flin * Math.cos(Math.PI * yNorm) * decayFactor
  }

  return { x: fx, y: fy }
}

export function computeTurbulence(
  current: number,
  castingSpeed: number,
  localVelocity: number,
  wallDist: number,
  k: number,
  epsilon: number,
  dt: number
): TurbulenceResult {
  const currentRatio = Math.max(current / REFERENCE_CURRENT, 0.05)
  const baseTurbIntensity = 0.05 * Math.sqrt(currentRatio)
  
  const shearProduction = 0.1 * localVelocity * localVelocity / Math.max(wallDist, 0.001)
  
  let newK = k + dt * (shearProduction - epsilon)
  let newEpsilon = epsilon + dt * (C_1_E * shearProduction * epsilon / Math.max(k, 1e-10) - C_2_E * epsilon * epsilon / Math.max(k, 1e-10))
  
  newK = Math.max(newK, baseTurbIntensity * baseTurbIntensity * localVelocity * localVelocity)
  newEpsilon = Math.max(newEpsilon, 1e-10)
  
  const nu_t = C_mu * newK * newK / Math.max(newEpsilon, 1e-10)
  
  const maxNuT = NU_LAMINAR * 1000
  const clampedNuT = Math.min(nu_t, maxNuT)
  
  return {
    nu_t: clampedNuT,
    k: newK,
    epsilon: newEpsilon
  }
}

export function initTurbulenceField(): { k: number[][]; epsilon: number[][] } {
  const k: number[][] = []
  const epsilon: number[][] = []
  
  for (let j = 0; j < GRID_ROWS; j++) {
    const kRow: number[] = []
    const eRow: number[] = []
    for (let i = 0; i < GRID_COLS; i++) {
      kRow.push(1e-5)
      eRow.push(1e-5)
    }
    k.push(kRow)
    epsilon.push(eRow)
  }
  
  return { k, epsilon }
}

export function solveMHDVelocityField(
  params: SimParams,
  iterations: number = 12
): FieldPoint[][] {
  const { current, frequency, mode, castingSpeed } = params
  const field: FieldPoint[][] = []
  
  const subCriticalFactor = current < CRITICAL_CURRENT
    ? 0.15 * (current / CRITICAL_CURRENT)
    : 1.0

  const dt = 0.05
  const relaxation = 0.6

  for (let j = 0; j < GRID_ROWS; j++) {
    const row: FieldPoint[] = []
    const yNorm = j / (GRID_ROWS - 1)
    const y = (yNorm - 0.5) * MOLD_HEIGHT

    for (let i = 0; i < GRID_COLS; i++) {
      const xNorm = i / (GRID_COLS - 1)
      const x = (xNorm - 0.5) * 2 * MOLD_RADIUS
      const r = Math.sqrt(x * x + y * y)
      const theta = Math.atan2(y, x)
      const wallDist = MOLD_RADIUS - r

      const geometricDecay = wallDist > 0 ? 1 - Math.exp(-wallDist / (MOLD_RADIUS * 0.3)) : 0
      const decayFactor = geometricDecay

      const emResult = computeMagneticField(current, frequency, wallDist, yNorm)
      const force = computeLorentzForce(emResult.B, frequency, mode, theta, yNorm, decayFactor)

      row.push({
        x: xNorm,
        y: yNorm,
        vx: 0,
        vy: 0,
        fx: force.x,
        fy: force.y,
        speed: 0,
        forceMag: Math.sqrt(force.x * force.x + force.y * force.y),
        B: emResult.B,
        skinDepth: emResult.skinDepth,
        turbKinEnergy: 1e-5,
        turbDissipation: 1e-5
      })
    }
    field.push(row)
  }

  const { k: turbK, epsilon: turbEps } = initTurbulenceField()

  for (let iter = 0; iter < iterations; iter++) {
    for (let j = 1; j < GRID_ROWS - 1; j++) {
      for (let i = 1; i < GRID_COLS - 1; i++) {
        const p = field[j][i]

        const isNearWall = i <= 1 || i >= GRID_COLS - 2 || j <= 1 || j >= GRID_ROWS - 2

        if (isNearWall) {
          p.vx *= 0.08
          p.vy *= 0.08
          continue
        }

        const xNorm = i / (GRID_COLS - 1)
        const yNorm = j / (GRID_ROWS - 1)
        const x = (xNorm - 0.5) * 2 * MOLD_RADIUS
        const y = (yNorm - 0.5) * MOLD_HEIGHT
        const r = Math.sqrt(x * x + y * y)
        const wallDist = MOLD_RADIUS - r

        const localSpeed = Math.sqrt(p.vx * p.vx + p.vy * p.vy)
        const turbResult = computeTurbulence(
          current, castingSpeed, localSpeed, wallDist,
          turbK[j][i], turbEps[j][i], dt
        )
        turbK[j][i] = turbResult.k
        turbEps[j][i] = turbResult.epsilon
        p.turbKinEnergy = turbResult.k
        p.turbDissipation = turbResult.epsilon

        const nu_eff = NU_LAMINAR + turbResult.nu_t
        const damping = 1 + (1 - subCriticalFactor) * 15
        const accX = (p.fx / STEEL_DENSITY - nu_eff * p.vx * damping)
        const accY = (p.fy / STEEL_DENSITY - nu_eff * p.vy * damping)

        const newVx = p.vx + relaxation * accX * dt * subCriticalFactor
        const newVy = p.vy + relaxation * accY * dt * subCriticalFactor

        const left = field[j][i - 1]
        const right = field[j][i + 1]
        const up = field[j - 1][i]
        const down = field[j + 1][i]

        const laplacianVx = (right.vx - 2 * p.vx + left.vx) * nu_eff * 1.5
        const laplacianVy = (down.vy - 2 * p.vy + up.vy) * nu_eff * 1.5

        p.vx = (newVx + laplacianVx * dt) * subCriticalFactor
        p.vy = (newVy + laplacianVy * dt) * subCriticalFactor

        const maxSpeed = 2.0 * subCriticalFactor
        const speed = Math.sqrt(p.vx * p.vx + p.vy * p.vy)
        if (speed > maxSpeed) {
          p.vx *= maxSpeed / Math.max(speed, 1e-6)
          p.vy *= maxSpeed / Math.max(speed, 1e-6)
        }

        p.speed = Math.sqrt(p.vx * p.vx + p.vy * p.vy)
      }
    }
  }

  return field
}

export function computeMeniscusProfileWithFlow(
  velocityField: FieldPoint[][],
  params: SimParams,
  time: number
): {
  profile: number[]
  heightDiff: number
  maxAmplitude: number
  meanHeight: number
} {
  const { frequency, mode } = params
  const omega = 2 * Math.PI * frequency
  const profilePoints = 48
  const profile: number[] = []

  let maxTangentialSpeed = 0
  for (let j = 0; j < GRID_ROWS; j++) {
    for (let i = 0; i < GRID_COLS; i++) {
      maxTangentialSpeed = Math.max(maxTangentialSpeed, velocityField[j][i].speed)
    }
  }

  const deltaH = (maxTangentialSpeed * maxTangentialSpeed * MOLD_RADIUS) /
    (2 * GRAVITY) * 120

  for (let i = 0; i < profilePoints; i++) {
    const theta = (i / profilePoints) * 2 * Math.PI
    let h: number

    if (mode === 'rotary') {
      h = deltaH * Math.cos(theta - omega * time * 0.1) *
        (1 + 0.2 * Math.sin(3 * theta - omega * time * 0.15))
    } else {
      h = deltaH * Math.cos(2 * theta) *
        Math.cos(omega * time * 0.1) * (1 + 0.15 * Math.sin(theta))
    }

    profile.push(h)
  }

  const minH = Math.min(...profile)
  const maxH = Math.max(...profile)
  const meanH = profile.reduce((s, h) => s + h, 0) / profile.length

  return {
    profile,
    heightDiff: maxH - minH,
    maxAmplitude: Math.max(Math.abs(minH), Math.abs(maxH)),
    meanHeight: meanH
  }
}

export function computeMHDSolution(
  params: SimParams,
  time: number = 0,
  iterations: number = 12
): MHDSolution {
  const velocityField = solveMHDVelocityField(params, iterations)
  const meniscusResult = computeMeniscusProfileWithFlow(velocityField, params, time)
  
  let maxVelocity = 0
  let maxLorentzForce = 0
  let totalPower = 0
  let totalSkinDepth = 0
  let maxTurbKinEnergy = 0
  let pointCount = 0

  for (const row of velocityField) {
    for (const p of row) {
      maxVelocity = Math.max(maxVelocity, p.speed)
      maxLorentzForce = Math.max(maxLorentzForce, p.forceMag)
      totalPower += p.speed * p.forceMag
      totalSkinDepth += p.skinDepth
      maxTurbKinEnergy = Math.max(maxTurbKinEnergy, p.turbKinEnergy)
      pointCount++
    }
  }

  return {
    velocityField,
    meniscusProfile: meniscusResult.profile,
    metrics: {
      maxVelocity: maxVelocity * 100,
      maxLorentzForce: maxLorentzForce * 1e3,
      meniscusHeightDiff: meniscusResult.heightDiff * 1000,
      stirringPower: totalPower * 1e6,
      avgSkinDepth: (totalSkinDepth / pointCount) * 1000,
      maxTurbKinEnergy
    }
  }
}

export function initializeParticles(count: number): Particle[] {
  const particles: Particle[] = []
  for (let i = 0; i < count; i++) {
    particles.push({
      x: 0.15 + Math.random() * 0.7,
      y: 0.1 + Math.random() * 0.8,
      age: Math.random() * 100,
      maxAge: 80 + Math.random() * 80,
      trail: [],
    })
  }
  return particles
}

export function updateParticles(
  particles: Particle[],
  field: FieldPoint[][],
  params: SimParams
): Particle[] {
  const { castingSpeed } = params

  return particles.map(p => {
    const gi = Math.min(Math.max(Math.floor(p.x * (GRID_COLS - 1)), 0), GRID_COLS - 2)
    const gj = Math.min(Math.max(Math.floor(p.y * (GRID_ROWS - 1)), 0), GRID_ROWS - 2)

    const fi = p.x * (GRID_COLS - 1) - gi
    const fj = p.y * (GRID_ROWS - 1) - gj

    const p00 = field[gj]?.[gi]
    const p10 = field[gj]?.[gi + 1]
    const p01 = field[gj + 1]?.[gi]
    const p11 = field[gj + 1]?.[gi + 1]

    if (!p00 || !p10 || !p01 || !p11) return { ...p, age: p.age + 1 }

    const vx = p00.vx * (1 - fi) * (1 - fj) + p10.vx * fi * (1 - fj) +
      p01.vx * (1 - fi) * fj + p11.vx * fi * fj
    const vy = p00.vy * (1 - fi) * (1 - fj) + p10.vy * fi * (1 - fj) +
      p01.vy * (1 - fi) * fj + p11.vy * fi * fj

    const speedScale = 0.15
    const newX = p.x + vx * speedScale
    const newY = p.y + vy * speedScale - castingSpeed * 0.0005

    const newTrail = [...p.trail, { x: p.x, y: p.y }].slice(-8)

    let newAge = p.age + 1
    let resetParticle = false

    if (newX < 0.05 || newX > 0.95 || newY < 0.05 || newY > 0.95 || newAge > p.maxAge) {
      resetParticle = true
    }

    if (resetParticle) {
      return {
        x: 0.15 + Math.random() * 0.7,
        y: 0.1 + Math.random() * 0.5,
        age: 0,
        maxAge: 80 + Math.random() * 80,
        trail: [],
      }
    }

    return {
      x: newX,
      y: newY,
      age: newAge,
      maxAge: p.maxAge,
      trail: newTrail,
    }
  })
}

export function computeElectromagneticField(params: SimParams): FieldPoint[][] {
  return solveMHDVelocityField(params, 1)
}

export function solveVelocityField(
  field: FieldPoint[][],
  params: SimParams,
  iterations: number = 8
): FieldPoint[][] {
  return solveMHDVelocityField(params, iterations)
}

export function computeMeniscusProfile(
  field: FieldPoint[][],
  params: SimParams,
  time: number
): number[] {
  return computeMeniscusProfileWithFlow(field, params, time).profile
}

export function computeMetrics(field: FieldPoint[][], meniscus: number[]) {
  let maxVelocity = 0
  let maxLorentzForce = 0
  let totalPower = 0

  for (const row of field) {
    for (const p of row) {
      maxVelocity = Math.max(maxVelocity, p.speed)
      maxLorentzForce = Math.max(maxLorentzForce, p.forceMag)
      totalPower += p.speed * p.forceMag
    }
  }

  const meniscusHeightDiff = Math.max(...meniscus) - Math.min(...meniscus)

  return {
    maxVelocity: maxVelocity * 100,
    maxLorentzForce: maxLorentzForce * 1e3,
    meniscusHeightDiff: meniscusHeightDiff * 1000,
    stirringPower: totalPower * 1e6,
  }
}

export {
  GRID_COLS,
  GRID_ROWS,
  MOLD_RADIUS,
  MOLD_HEIGHT,
  STEEL_DENSITY,
  STEEL_CONDUCTIVITY,
  GRAVITY,
  NU_LAMINAR as VISCOSITY_COEFF,
  MU_0,
  CRITICAL_CURRENT,
  REFERENCE_CURRENT,
  COIL_TURNS
}
