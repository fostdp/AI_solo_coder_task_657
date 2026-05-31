import { Router, type Request, type Response } from 'express'
import {
  computeMHDSolution,
  type SimParams,
} from '../../src/utils/physics.js'

export interface OptimizationTarget {
  targetVelocity?: number
  targetMeniscusHeight?: number
  targetPower?: number
  weightVelocity?: number
  weightMeniscus?: number
  weightPower?: number
  weightUniformity?: number
}

export interface OptimizationConstraints {
  minCurrent?: number
  maxCurrent?: number
  minFrequency?: number
  maxFrequency?: number
  mode?: 'rotary' | 'linear' | 'both'
  maxPowerDensity?: number
}

export interface OptimizationResult {
  bestParams: SimParams
  bestMetrics: {
    maxVelocity: number
    meniscusHeightDiff: number
    stirringPower: number
    uniformity: number
    fitness: number
  }
  iterationHistory: {
    iteration: number
    current: number
    frequency: number
    fitness: number
    velocity: number
    meniscus: number
    power: number
  }[]
  convergence: {
    iterations: number
    finalFitness: number
    improvementRate: number
  }
}

const router = Router()

function evaluateFitness(
  params: SimParams,
  target: OptimizationTarget
): {
  fitness: number
  metrics: {
    maxVelocity: number
    meniscusHeightDiff: number
    stirringPower: number
    uniformity: number
  }
} {
  const solution = computeMHDSolution(params, 0, 8)

  let uniformity = 0
  let totalSpeed = 0
  let count = 0
  for (const row of solution.velocityField) {
    for (const p of row) {
      totalSpeed += p.speed
      count++
    }
  }
  const avgSpeed = totalSpeed / Math.max(count, 1)

  let variance = 0
  for (const row of solution.velocityField) {
    for (const p of row) {
      variance += Math.pow(p.speed - avgSpeed, 2)
    }
  }
  uniformity = 1 / (1 + Math.sqrt(variance / count))

  const wV = target.weightVelocity ?? 0.4
  const wM = target.weightMeniscus ?? 0.25
  const wP = target.weightPower ?? 0.2
  const wU = target.weightUniformity ?? 0.15

  let fitnessVelocity = 1
  if (target.targetVelocity) {
    const velRatio = solution.metrics.maxVelocity / target.targetVelocity
    fitnessVelocity = Math.exp(-Math.pow(velRatio - 1, 2) * 4)
  } else {
    fitnessVelocity = Math.min(solution.metrics.maxVelocity / 20, 1)
  }

  let fitnessMeniscus = 1
  if (target.targetMeniscusHeight) {
    const mRatio = solution.metrics.meniscusHeightDiff / target.targetMeniscusHeight
    fitnessMeniscus = Math.exp(-Math.pow(mRatio - 1, 2) * 4)
  } else {
    fitnessMeniscus = Math.exp(-Math.pow(solution.metrics.meniscusHeightDiff / 15, 2) * 2)
  }

  let fitnessPower = 1
  if (target.targetPower) {
    const pRatio = solution.metrics.stirringPower / target.targetPower
    fitnessPower = Math.exp(-Math.pow(pRatio - 1, 2) * 2)
  } else {
    fitnessPower = Math.exp(-solution.metrics.stirringPower / 500)
  }

  const fitnessUniformity = uniformity

  const totalFitness =
    wV * fitnessVelocity +
    wM * fitnessMeniscus +
    wP * fitnessPower +
    wU * fitnessUniformity

  return {
    fitness: totalFitness,
    metrics: {
      maxVelocity: solution.metrics.maxVelocity,
      meniscusHeightDiff: solution.metrics.meniscusHeightDiff,
      stirringPower: solution.metrics.stirringPower,
      uniformity
    }
  }
}

function optimizeGenetic(
  target: OptimizationTarget,
  constraints: OptimizationConstraints
): OptimizationResult {
  const minI = constraints.minCurrent ?? 50
  const maxI = constraints.maxCurrent ?? 600
  const minF = constraints.minFrequency ?? 2
  const maxF = constraints.maxFrequency ?? 20

  const populationSize = 16
  const maxGenerations = 25
  const mutationRate = 0.2
  const crossoverRate = 0.7

  let population: { params: SimParams; fitness: number; metrics: any }[] = []

  for (let i = 0; i < populationSize; i++) {
    const current = minI + Math.random() * (maxI - minI)
    const frequency = minF + Math.random() * (maxF - minF)
    const mode = constraints.mode === 'both'
      ? (Math.random() > 0.5 ? 'rotary' : 'linear')
      : (constraints.mode ?? 'rotary')

    const params: SimParams = {
      current: Math.round(current),
      frequency: Math.round(frequency * 10) / 10,
      mode: mode as 'rotary' | 'linear',
      castingSpeed: 1.2
    }

    const result = evaluateFitness(params, target)
    population.push({ params, fitness: result.fitness, metrics: result.metrics })
  }

  const history: OptimizationResult['iterationHistory'] = []

  for (let gen = 0; gen < maxGenerations; gen++) {
    population.sort((a, b) => b.fitness - a.fitness)

    const best = population[0]
    history.push({
      iteration: gen + 1,
      current: best.params.current,
      frequency: best.params.frequency,
      fitness: best.fitness,
      velocity: best.metrics.maxVelocity,
      meniscus: best.metrics.meniscusHeightDiff,
      power: best.metrics.stirringPower
    })

    if (gen > 5) {
      const recent = history.slice(-5)
      const avgImprovement = recent.reduce((s, h, i, arr) => {
        if (i === 0) return 0
        return s + (h.fitness - arr[i - 1].fitness)
      }, 0) / 4
      if (avgImprovement < 0.001 && best.fitness > 0.7) break
    }

    const newPopulation: typeof population = []
    newPopulation.push(population[0])
    newPopulation.push(population[1])

    while (newPopulation.length < populationSize) {
      const parent1 = tournamentSelection(population, 3)
      const parent2 = tournamentSelection(population, 3)

      let childParams: SimParams

      if (Math.random() < crossoverRate) {
        childParams = {
          current: Math.random() > 0.5 ? parent1.params.current : parent2.params.current,
          frequency: Math.random() > 0.5 ? parent1.params.frequency : parent2.params.frequency,
          mode: Math.random() > 0.5 ? parent1.params.mode : parent2.params.mode,
          castingSpeed: 1.2
        }
      } else {
        childParams = { ...parent1.params }
      }

      if (Math.random() < mutationRate) {
        const mutationType = Math.floor(Math.random() * 2)
        if (mutationType === 0) {
          childParams.current += (Math.random() - 0.5) * 100
          childParams.current = Math.max(minI, Math.min(maxI, Math.round(childParams.current)))
        } else {
          childParams.frequency += (Math.random() - 0.5) * 4
          childParams.frequency = Math.max(minF, Math.min(maxF, Math.round(childParams.frequency * 10) / 10))
        }
      }

      const result = evaluateFitness(childParams, target)
      newPopulation.push({ params: childParams, fitness: result.fitness, metrics: result.metrics })
    }

    population = newPopulation
  }

  population.sort((a, b) => b.fitness - a.fitness)
  const best = population[0]

  const initialFitness = history[0]?.fitness ?? 0
  const improvementRate = history.length > 1
    ? (best.fitness - initialFitness) / Math.max(initialFitness, 0.001)
    : 0

  return {
    bestParams: best.params,
    bestMetrics: {
      maxVelocity: best.metrics.maxVelocity,
      meniscusHeightDiff: best.metrics.meniscusHeightDiff,
      stirringPower: best.metrics.stirringPower,
      uniformity: best.metrics.uniformity,
      fitness: best.fitness
    },
    iterationHistory: history,
    convergence: {
      iterations: history.length,
      finalFitness: best.fitness,
      improvementRate
    }
  }
}

function tournamentSelection(
  population: { params: SimParams; fitness: number }[],
  tournamentSize: number
) {
  const tournament: typeof population = []
  for (let i = 0; i < tournamentSize; i++) {
    tournament.push(population[Math.floor(Math.random() * population.length)])
  }
  tournament.sort((a, b) => b.fitness - a.fitness)
  return tournament[0]
}

router.post('/', (req: Request, res: Response) => {
  try {
    const { target = {}, constraints = {} } = req.body

    const result = optimizeGenetic(target, constraints)

    res.json({
      success: true,
      data: result
    })
  } catch (error) {
    console.error('Optimization error:', error)
    res.status(500).json({
      success: false,
      error: 'Failed to perform optimization'
    })
  }
})

router.post('/evaluate', (req: Request, res: Response) => {
  try {
    const { params, target = {} } = req.body

    if (!params) {
      res.status(400).json({ success: false, error: 'params is required' })
      return
    }

    const result = evaluateFitness(params, target)

    res.json({
      success: true,
      data: {
        fitness: result.fitness,
        metrics: result.metrics
      }
    })
  } catch (error) {
    console.error('Evaluation error:', error)
    res.status(500).json({
      success: false,
      error: 'Failed to evaluate parameters'
    })
  }
})

router.get('/presets', (_req: Request, res: Response) => {
  res.json({
    success: true,
    data: [
      {
        id: 'high_mixing',
        name: '强搅拌混合',
        description: '追求高流速，适用于成分均匀化',
        target: {
          weightVelocity: 0.5,
          weightMeniscus: 0.2,
          weightPower: 0.15,
          weightUniformity: 0.15
        },
        constraints: {
          minCurrent: 200,
          maxCurrent: 600,
          minFrequency: 3,
          maxFrequency: 10,
          mode: 'rotary'
        }
      },
      {
        id: 'surface_quality',
        name: '表面质量优先',
        description: '控制弯月面波动，减少表面缺陷',
        target: {
          weightVelocity: 0.2,
          weightMeniscus: 0.5,
          targetMeniscusHeight: 5,
          weightPower: 0.15,
          weightUniformity: 0.15
        },
        constraints: {
          minCurrent: 100,
          maxCurrent: 400,
          minFrequency: 2,
          maxFrequency: 8,
          mode: 'both'
        }
      },
      {
        id: 'energy_efficient',
        name: '节能高效',
        description: '低功率消耗，平衡搅拌效果',
        target: {
          weightVelocity: 0.3,
          weightMeniscus: 0.2,
          weightPower: 0.4,
          weightUniformity: 0.1
        },
        constraints: {
          minCurrent: 100,
          maxCurrent: 400,
          minFrequency: 2,
          maxFrequency: 15,
          mode: 'both'
        }
      },
      {
        id: 'uniform_flow',
        name: '流场均匀性',
        description: '追求流场分布均匀',
        target: {
          weightVelocity: 0.25,
          weightMeniscus: 0.15,
          weightPower: 0.15,
          weightUniformity: 0.45
        },
        constraints: {
          minCurrent: 150,
          maxCurrent: 500,
          minFrequency: 3,
          maxFrequency: 12,
          mode: 'both'
        }
      }
    ]
  })
})

export default router
