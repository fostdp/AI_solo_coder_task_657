import { Router, type Request, type Response } from 'express'
import {
  computeMHDSolution,
  type SimParams,
} from '../../src/utils/physics.js'

export interface QualityPrediction {
  overallScore: number
  overallGrade: 'Excellent' | 'Good' | 'Fair' | 'Poor'
  surfaceQuality: {
    score: number
    grade: string
    oscillationMarkDepth: number
    meniscusStability: number
    heatFluxUniformity: number
    defectRisk: string
  }
  internalQuality: {
    score: number
    grade: string
    macrosegregationIndex: number
    inclusionFloatation: number
    equiaxedRatio: number
    porosityRisk: string
  }
  processEfficiency: {
    score: number
    grade: string
    powerDensity: number
    mixingEfficiency: number
    temperatureGradient: number
    productivityIndex: number
  }
  recommendations: {
    category: string
    priority: 'high' | 'medium' | 'low'
    suggestion: string
    expectedImprovement: number
  }[]
  sensitivityAnalysis: {
    parameter: string
    currentValue: number
    optimalRange: [number, number]
    impact: number
  }[]
}

const router = Router()

function predictSurfaceQuality(
  metrics: {
    maxVelocity: number
    meniscusHeightDiff: number
    avgSkinDepth: number
  },
  params: SimParams
): QualityPrediction['surfaceQuality'] {
  const { maxVelocity, meniscusHeightDiff } = metrics

  const oscillationMarkDepth = 0.1 + 0.05 * meniscusHeightDiff + 0.02 * maxVelocity
  const meniscusStability = Math.exp(-Math.pow(meniscusHeightDiff / 8, 2))
  const heatFluxUniformity = Math.exp(-Math.pow(maxVelocity / 15, 2) * 0.5)

  const w1 = 0.35
  const w2 = 0.4
  const w3 = 0.25
  const score = 100 * (
    w1 * (1 - Math.min(oscillationMarkDepth / 1.5, 1)) +
    w2 * meniscusStability +
    w3 * heatFluxUniformity
  )

  let grade = 'Poor'
  if (score >= 85) grade = 'Excellent'
  else if (score >= 70) grade = 'Good'
  else if (score >= 55) grade = 'Fair'

  let defectRisk = 'High'
  if (score >= 80) defectRisk = 'Very Low'
  else if (score >= 65) defectRisk = 'Low'
  else if (score >= 50) defectRisk = 'Medium'

  return {
    score: Math.max(0, Math.min(100, score)),
    grade,
    oscillationMarkDepth,
    meniscusStability,
    heatFluxUniformity,
    defectRisk
  }
}

function predictInternalQuality(
  metrics: {
    maxVelocity: number
    maxTurbKinEnergy: number
    uniformity: number
  },
  params: SimParams
): QualityPrediction['internalQuality'] {
  const { maxVelocity, maxTurbKinEnergy, uniformity } = metrics

  const macrosegregationIndex = 1 - Math.exp(-maxVelocity / 8)
  const inclusionFloatation = Math.min(maxVelocity / 5, 1)
  const equiaxedRatio = 0.3 + 0.5 * uniformity + 0.2 * Math.min(maxTurbKinEnergy * 100, 1)

  const w1 = 0.35
  const w2 = 0.3
  const w3 = 0.35
  const score = 100 * (
    w1 * (1 - macrosegregationIndex) +
    w2 * inclusionFloatation +
    w3 * equiaxedRatio
  )

  let grade = 'Poor'
  if (score >= 85) grade = 'Excellent'
  else if (score >= 70) grade = 'Good'
  else if (score >= 55) grade = 'Fair'

  let porosityRisk = 'High'
  if (score >= 80) porosityRisk = 'Very Low'
  else if (score >= 65) porosityRisk = 'Low'
  else if (score >= 50) porosityRisk = 'Medium'

  return {
    score: Math.max(0, Math.min(100, score)),
    grade,
    macrosegregationIndex,
    inclusionFloatation,
    equiaxedRatio,
    porosityRisk
  }
}

function predictProcessEfficiency(
  metrics: {
    maxVelocity: number
    stirringPower: number
    uniformity: number
  },
  params: SimParams
): QualityPrediction['processEfficiency'] {
  const { maxVelocity, stirringPower, uniformity } = metrics

  const powerDensity = stirringPower / 1000
  const mixingEfficiency = Math.min(maxVelocity / 10, 1) * uniformity
  const temperatureGradient = 1 - 0.5 * Math.min(maxVelocity / 15, 1)
  const productivityIndex = (1 - powerDensity / 10) * mixingEfficiency

  const w1 = 0.25
  const w2 = 0.35
  const w3 = 0.2
  const w4 = 0.2
  const score = 100 * (
    w1 * (1 - Math.min(powerDensity / 5, 1)) +
    w2 * mixingEfficiency +
    w3 * (1 - temperatureGradient) +
    w4 * Math.max(0, productivityIndex)
  )

  let grade = 'Poor'
  if (score >= 85) grade = 'Excellent'
  else if (score >= 70) grade = 'Good'
  else if (score >= 55) grade = 'Fair'

  return {
    score: Math.max(0, Math.min(100, score)),
    grade,
    powerDensity,
    mixingEfficiency,
    temperatureGradient,
    productivityIndex: Math.max(0, productivityIndex)
  }
}

function generateRecommendations(
  prediction: QualityPrediction,
  params: SimParams
): QualityPrediction['recommendations'] {
  const recommendations: QualityPrediction['recommendations'] = []

  if (prediction.surfaceQuality.score < 70) {
    if (prediction.surfaceQuality.meniscusStability < 0.7) {
      recommendations.push({
        category: '表面质量',
        priority: 'high',
        suggestion: '降低搅拌频率以减少弯月面波动，建议频率降低0.5-1.0Hz',
        expectedImprovement: 15
      })
    }
    if (prediction.surfaceQuality.heatFluxUniformity < 0.6) {
      recommendations.push({
        category: '表面质量',
        priority: 'medium',
        suggestion: '降低电流以减小最大流速，改善热流均匀性',
        expectedImprovement: 10
      })
    }
  }

  if (prediction.internalQuality.score < 70) {
    if (prediction.internalQuality.macrosegregationIndex > 0.5) {
      recommendations.push({
        category: '内部质量',
        priority: 'high',
        suggestion: '降低搅拌强度以减轻宏观偏析，建议电流降低50-100A',
        expectedImprovement: 12
      })
    }
    if (prediction.internalQuality.equiaxedRatio < 0.5) {
      recommendations.push({
        category: '内部质量',
        priority: 'medium',
        suggestion: '增加搅拌强度促进等轴晶形成，建议增加频率1-2Hz',
        expectedImprovement: 8
      })
    }
  }

  if (prediction.processEfficiency.score < 70) {
    if (prediction.processEfficiency.powerDensity > 3) {
      recommendations.push({
        category: '过程效率',
        priority: 'medium',
        suggestion: '优化参数降低功率密度，考虑切换到线性模式',
        expectedImprovement: 10
      })
    }
    if (prediction.processEfficiency.mixingEfficiency < 0.5) {
      recommendations.push({
        category: '过程效率',
        priority: 'low',
        suggestion: '增加搅拌强度提高混合效率',
        expectedImprovement: 5
      })
    }
  }

  if (recommendations.length === 0) {
    recommendations.push({
      category: '综合建议',
      priority: 'low',
      suggestion: '当前参数配置良好，可保持现有设置',
      expectedImprovement: 0
    })
  }

  return recommendations
}

function generateSensitivityAnalysis(
  params: SimParams,
  prediction: QualityPrediction
): QualityPrediction['sensitivityAnalysis'] {
  return [
    {
      parameter: '电流',
      currentValue: params.current,
      optimalRange: [200, 400],
      impact: prediction.processEfficiency.powerDensity > 5 ? 0.4 : 0.25
    },
    {
      parameter: '频率',
      currentValue: params.frequency,
      optimalRange: [3, 8],
      impact: prediction.surfaceQuality.meniscusStability < 0.6 ? 0.35 : 0.2
    },
    {
      parameter: '模式',
      currentValue: params.mode === 'rotary' ? 1 : 0,
      optimalRange: [0, 1],
      impact: 0.15
    },
    {
      parameter: '拉速',
      currentValue: params.castingSpeed,
      optimalRange: [0.8, 1.5],
      impact: 0.2
    }
  ]
}

router.post('/predict', (req: Request, res: Response) => {
  try {
    const { params } = req.body

    if (!params) {
      res.status(400).json({ success: false, error: 'params is required' })
      return
    }

    const solution = computeMHDSolution(params, 0, 10)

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

    const surfaceQuality = predictSurfaceQuality(
      {
        maxVelocity: solution.metrics.maxVelocity,
        meniscusHeightDiff: solution.metrics.meniscusHeightDiff,
        avgSkinDepth: solution.metrics.avgSkinDepth
      },
      params
    )

    const internalQuality = predictInternalQuality(
      {
        maxVelocity: solution.metrics.maxVelocity,
        maxTurbKinEnergy: solution.metrics.maxTurbKinEnergy,
        uniformity
      },
      params
    )

    const processEfficiency = predictProcessEfficiency(
      {
        maxVelocity: solution.metrics.maxVelocity,
        stirringPower: solution.metrics.stirringPower,
        uniformity
      },
      params
    )

    const overallScore = (
      surfaceQuality.score * 0.4 +
      internalQuality.score * 0.35 +
      processEfficiency.score * 0.25
    )

    let overallGrade: QualityPrediction['overallGrade'] = 'Poor'
    if (overallScore >= 85) overallGrade = 'Excellent'
    else if (overallScore >= 70) overallGrade = 'Good'
    else if (overallScore >= 55) overallGrade = 'Fair'

    const prediction: QualityPrediction = {
      overallScore,
      overallGrade,
      surfaceQuality,
      internalQuality,
      processEfficiency,
      recommendations: [],
      sensitivityAnalysis: []
    }

    prediction.recommendations = generateRecommendations(prediction, params)
    prediction.sensitivityAnalysis = generateSensitivityAnalysis(params, prediction)

    res.json({
      success: true,
      data: prediction
    })
  } catch (error) {
    console.error('Quality prediction error:', error)
    res.status(500).json({
      success: false,
      error: 'Failed to predict quality'
    })
  }
})

router.get('/benchmarks', (_req: Request, res: Response) => {
  res.json({
    success: true,
    data: {
      grades: [
        { grade: 'Excellent', minScore: 85, description: '铸坯质量优秀，缺陷率极低' },
        { grade: 'Good', minScore: 70, description: '铸坯质量良好，缺陷率可控' },
        { grade: 'Fair', minScore: 55, description: '铸坯质量一般，需关注缺陷' },
        { grade: 'Poor', minScore: 0, description: '铸坯质量较差，建议调整参数' }
      ],
      typicalParams: [
        {
          name: '低碳钢常规',
          current: 250,
          frequency: 5,
          mode: 'rotary',
          expectedScore: 75
        },
        {
          name: '高碳钢高质量',
          current: 350,
          frequency: 4,
          mode: 'rotary',
          expectedScore: 82
        },
        {
          name: '高速连铸',
          current: 300,
          frequency: 6,
          mode: 'linear',
          expectedScore: 70
        }
      ]
    }
  })
})

export default router
