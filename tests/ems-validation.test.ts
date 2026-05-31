import {
  computeElectromagneticField,
  solveVelocityField,
  computeMeniscusProfile,
  computeMetrics,
} from '../src/utils/physics'

const GRID_COLS = 24
const GRID_ROWS = 32

interface TestResult {
  testName: string
  passed: boolean
  assertions: {
    name: string
    passed: boolean
    expected: string
    actual: string
    detail?: string
  }[]
}

const allResults: TestResult[] = []

function assert(
  testName: string,
  condition: boolean,
  assertionName: string,
  expected: any,
  actual: any,
  detail?: string
): boolean {
  const passed = condition
  let existing = allResults.find(r => r.testName === testName)
  if (!existing) {
    existing = { testName, passed: true, assertions: [] }
    allResults.push(existing)
  }
  if (!passed) {
    existing.passed = false
  }
  existing.assertions.push({
    name: assertionName,
    passed,
    expected: String(expected),
    actual: String(actual),
    detail,
  })
  return passed
}

function printResults() {
  console.log('\n' + '='.repeat(80))
  console.log('电磁搅拌连铸模拟 - 测试验证报告')
  console.log('='.repeat(80) + '\n')

  let totalPassed = 0
  let totalAssertions = 0

  for (const result of allResults) {
    totalAssertions += result.assertions.length
    if (result.passed) totalPassed++

    const status = result.passed ? '✅ 通过' : '❌ 失败'
    console.log(`${status}  ${result.testName}`)
    console.log('-'.repeat(80))

    for (const a of result.assertions) {
      const aStatus = a.passed ? '  ✓' : '  ✗'
      console.log(`${aStatus} ${a.name}`)
      if (!a.passed) {
        console.log(`     期望值: ${a.expected}`)
        console.log(`     实际值: ${a.actual}`)
        if (a.detail) console.log(`     说明: ${a.detail}`)
      }
    }
    console.log()
  }

  console.log('='.repeat(80))
  console.log(`总计: ${totalPassed}/${allResults.length} 测试通过, ` +
    `${allResults.reduce((s, r) => s + r.assertions.filter(a => a.passed).length, 0)}/${totalAssertions} 断言通过`)
  console.log('='.repeat(80))

  const failedTests = allResults.filter(r => !r.passed)
  if (failedTests.length > 0) {
    console.log('\n=== 失败用例明细 ===\n')
    for (const result of failedTests) {
      console.log(`❌ ${result.testName}`)
      for (const a of result.assertions.filter(x => !x.passed)) {
        console.log(`   ✗ ${a.name}`)
        console.log(`     期望: ${a.expected}`)
        console.log(`     实际: ${a.actual}`)
        if (a.detail) console.log(`     ${a.detail}`)
        console.log()
      }
    }
    process.exit(1)
  } else {
    console.log('\n🎉 所有测试通过！')
    process.exit(0)
  }
}

async function test1_FrequencyResponse() {
  const testName = '测试1: 频率2-20Hz搅拌流速先增后减'

  const currents = [200, 300]
  const modes = ['rotary', 'linear'] as const

  for (const current of currents) {
    for (const mode of modes) {
      const freqPoints = [2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 20]
      const velocities: number[] = []
      const lorentzForces: number[] = []
      const meniscusDiffs: number[] = []

      for (const freq of freqPoints) {
        const params = { current, frequency: freq, mode, castingSpeed: 1.2 }
        const emField = computeElectromagneticField(params)
        const velField = solveVelocityField(emField, params, 12)
        const meniscus = computeMeniscusProfile(velField, params, 0)
        const metrics = computeMetrics(velField, meniscus)

        let maxV = 0
        let maxF = 0
        for (const row of velField) {
          for (const p of row) {
            maxV = Math.max(maxV, p.speed)
            maxF = Math.max(maxF, p.forceMag)
          }
        }
        velocities.push(maxV * 100)
        lorentzForces.push(maxF * 1000)
        meniscusDiffs.push(metrics.meniscusHeightDiff)
      }

      const peakIdx = velocities.indexOf(Math.max(...velocities))
      const peakFreq = freqPoints[peakIdx]

      assert(
        testName,
        peakIdx > 0 && peakIdx < freqPoints.length - 1,
        `[${mode} ${current}A] 流速峰值出现在频率区间内`,
        `峰值在 4-10Hz 之间`,
        `峰值在 ${peakFreq}Hz (索引 ${peakIdx}/${freqPoints.length - 1})`,
        `趋肤效应应使高频流速下降，峰值不应出现在端点`
      )

      assert(
        testName,
        peakFreq >= 3 && peakFreq <= 10,
        `[${mode} ${current}A] 峰值频率在合理范围`,
        `3Hz ≤ f_peak ≤ 10Hz`,
        `f_peak = ${peakFreq}Hz`,
        `趋肤深度与磁场穿透的平衡应在此区间出现峰值`
      )

      const freq2V = velocities[0]
      const freq20V = velocities[velocities.length - 1]
      const peakV = velocities[peakIdx]

      assert(
        testName,
        freq2V < peakV,
        `[${mode} ${current}A] 2Hz流速 < 峰值流速`,
        `v(2Hz) < v_peak`,
        `v(2Hz)=${freq2V.toFixed(2)} cm/s, v_peak=${peakV.toFixed(2)} cm/s`,
        `低频时 omega 小，洛伦兹力未充分发展`
      )

      assert(
        testName,
        freq20V < peakV * 0.9,
        `[${mode} ${current}A] 20Hz流速显著低于峰值`,
        `v(20Hz) < 0.9 * v_peak`,
        `v(20Hz)=${freq20V.toFixed(2)} cm/s, 0.9*v_peak=${(peakV * 0.9).toFixed(2)} cm/s`,
        `高频趋肤效应应使流速下降超过10%`
      )

      const meniscusPeakIdx = meniscusDiffs.indexOf(Math.max(...meniscusDiffs))
      const meniscusPeakFreq = freqPoints[meniscusPeakIdx]

      assert(
        testName,
        Math.abs(meniscusPeakIdx - peakIdx) <= 2,
        `[${mode} ${current}A] 弯月面峰值与流速峰值同步`,
        `弯月面峰值频率 ≈ 流速峰值频率 (±2个采样点)`,
        `弯月面峰值=${meniscusPeakFreq}Hz, 流速峰值=${peakFreq}Hz`,
        `弯月面高度由离心力决定，应与流速趋势一致`
      )

      const isIncreasing = (arr: number[]) => {
        for (let i = 1; i <= peakIdx; i++) {
          if (arr[i] < arr[i - 1] * 0.95) return false
        }
        return true
      }
      const isDecreasing = (arr: number[]) => {
        for (let i = peakIdx + 1; i < arr.length; i++) {
          if (arr[i] > arr[i - 1] * 1.05) return false
        }
        return true
      }

      assert(
        testName,
        isIncreasing(velocities),
        `[${mode} ${current}A] 峰值前流速单调递增`,
        `v(f) 在 [2Hz, f_peak] 非递减`,
        `峰值前流速序列: ${velocities.slice(0, peakIdx + 1).map(v => v.toFixed(1)).join(', ')}`,
        `低频段未达趋肤极限，流速应随频率增加`
      )

      assert(
        testName,
        isDecreasing(velocities),
        `[${mode} ${current}A] 峰值后流速单调递减`,
        `v(f) 在 [f_peak, 20Hz] 非递增`,
        `峰值后流速序列: ${velocities.slice(peakIdx).map(v => v.toFixed(1)).join(', ')}`,
        `高频段趋肤效应主导，流速应随频率下降`
      )
    }
  }
}

async function test2_CurrentResponse() {
  const testName = '测试2: 电流200-600A洛伦兹力递增'

  const frequencies = [3, 6, 10]
  const modes = ['rotary', 'linear'] as const

  for (const freq of frequencies) {
    for (const mode of modes) {
      const currentPoints = [200, 250, 300, 350, 400, 450, 500, 550, 600]
      const lorentzForces: number[] = []
      const velocities: number[] = []
      const powers: number[] = []

      for (const current of currentPoints) {
        const params = { current, frequency: freq, mode, castingSpeed: 1.2 }
        const emField = computeElectromagneticField(params)
        const velField = solveVelocityField(emField, params, 12)
        const meniscus = computeMeniscusProfile(velField, params, 0)
        const metrics = computeMetrics(velField, meniscus)

        let maxF = 0
        let maxV = 0
        let totalPower = 0
        for (const row of velField) {
          for (const p of row) {
            maxF = Math.max(maxF, p.forceMag)
            maxV = Math.max(maxV, p.speed)
            totalPower += p.speed * p.forceMag
          }
        }
        lorentzForces.push(maxF * 1000)
        velocities.push(maxV * 100)
        powers.push(totalPower * 1e6)
      }

      const isMonotonicForce = lorentzForces.every((v, i) =>
        i === 0 || v >= lorentzForces[i - 1] * 0.98
      )

      assert(
        testName,
        isMonotonicForce,
        `[${mode} ${freq}Hz] 洛伦兹力随电流单调递增`,
        `F(I) 随 I 非递减 (容差2%)`,
        `力序列: ${lorentzForces.map(v => v.toFixed(3)).join(', ')}`,
        `B ∝ I，F ∝ B² ∝ I²，应单调递增`
      )

      const forceAt200 = lorentzForces[0]
      const forceAt600 = lorentzForces[lorentzForces.length - 1]
      const expectedRatioLow = 2.5
      const expectedRatioHigh = 11

      assert(
        testName,
        forceAt600 >= forceAt200 * expectedRatioLow,
        `[${mode} ${freq}Hz] 600A力/200A力 ≥ 2.5倍`,
        `F(600)/F(200) ≥ ${expectedRatioLow}`,
        `比值 = ${(forceAt600 / forceAt200).toFixed(2)}`,
        `理论上F∝I²，600/200=3倍，平方为9倍，考虑趋肤效应至少2.5倍`
      )

      assert(
        testName,
        forceAt600 <= forceAt200 * expectedRatioHigh,
        `[${mode} ${freq}Hz] 600A力/200A力 ≤ 11倍`,
        `F(600)/F(200) ≤ ${expectedRatioHigh}`,
        `比值 = ${(forceAt600 / forceAt200).toFixed(2)}`,
        `即使理想平方关系也仅为9倍，11倍为合理上限`
      )

      const isMonotonicVelocity = velocities.every((v, i) =>
        i === 0 || v >= velocities[i - 1] * 0.95
      )

      assert(
        testName,
        isMonotonicVelocity,
        `[${mode} ${freq}Hz] 流速随电流递增`,
        `v(I) 随 I 非递减 (容差5%)`,
        `流速序列: ${velocities.map(v => v.toFixed(2)).join(', ')} cm/s`,
        `更大的驱动力应产生更高的流速`
      )

      const linRegForce = (() => {
        const n = currentPoints.length
        let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0
        for (let i = 0; i < n; i++) {
          const x = currentPoints[i] * currentPoints[i]
          const y = lorentzForces[i]
          sumX += x
          sumY += y
          sumXY += x * y
          sumX2 += x * x
        }
        const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX)
        const intercept = (sumY - slope * sumX) / n
        let r2 = 0
        const yMean = sumY / n
        let ssTotal = 0, ssRes = 0
        for (let i = 0; i < n; i++) {
          const x = currentPoints[i] * currentPoints[i]
          const y = lorentzForces[i]
          const yPred = slope * x + intercept
          ssTotal += (y - yMean) ** 2
          ssRes += (y - yPred) ** 2
        }
        r2 = 1 - ssRes / ssTotal
        return { slope, intercept, r2 }
      })()

      assert(
        testName,
        linRegForce.r2 >= 0.90,
        `[${mode} ${freq}Hz] 力-电流平方关系线性度 R² ≥ 0.90`,
        `R² ≥ 0.90`,
        `R² = ${linRegForce.r2.toFixed(4)}`,
        `F ∝ I² 是电磁力基本关系，线性度应很高`
      )

      assert(
        testName,
        linRegForce.slope > 0,
        `[${mode} ${freq}Hz] 力-电流平方回归斜率为正`,
        `斜率 > 0`,
        `斜率 = ${linRegForce.slope.toFixed(6)} kN/m³ per A²`,
        `电流增加应导致力增加`
      )

      const powerReg = (() => {
        const n = currentPoints.length
        let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0
        for (let i = 0; i < n; i++) {
          const x = Math.log(currentPoints[i])
          const y = Math.log(powers[i])
          sumX += x
          sumY += y
          sumXY += x * y
          sumX2 += x * x
        }
        const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX)
        return { powerExponent: slope }
      })()

      assert(
        testName,
        powerReg.powerExponent >= 2.5 && powerReg.powerExponent <= 5.0,
        `[${mode} ${freq}Hz] 功率-电流指数在2.5-5.0之间`,
        `2.5 ≤ d(logP)/d(logI) ≤ 5.0`,
        `指数 = ${powerReg.powerExponent.toFixed(2)}`,
        `理论上P∝I²（力）×I（流速）= I³，允许一定偏差`
      )
    }
  }
}

async function test3_BackendMeniscusData() {
  const testName = '测试3: 后端流场数据包含弯月面波动数值'

  const baseUrl = 'http://localhost:3001'

  try {
    const testSnapshotName = `test-meniscus-${Date.now()}`
    const testParams = { current: 250, frequency: 5, mode: 'rotary', castingSpeed: 1.5 }

    const emField = computeElectromagneticField(testParams as any)
    const velField = solveVelocityField(emField, testParams as any, 12)
    const meniscus = computeMeniscusProfile(velField, testParams as any, 0.5)
    const metrics = computeMetrics(velField, meniscus)

    const fieldData = velField.map(row =>
      row.map(p => ({
        x: p.x, y: p.y,
        vx: p.vx, vy: p.vy,
        fx: p.fx, fy: p.fy,
        speed: p.speed, forceMag: p.forceMag
      }))
    )

    const lorentzData = velField.map(row =>
      row.map(p => ({ fx: p.fx, fy: p.fy, mag: p.forceMag }))
    )

    const createRes = await fetch(`${baseUrl}/api/snapshots`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: testSnapshotName,
        current: testParams.current,
        frequency: testParams.frequency,
        mode: testParams.mode,
        castingSpeed: testParams.castingSpeed,
        velocityField: fieldData,
        lorentzField: lorentzData,
        meniscusProfile: meniscus,
        maxVelocity: metrics.maxVelocity,
        maxLorentzForce: metrics.maxLorentzForce,
        meniscusHeightDiff: metrics.meniscusHeightDiff,
        stirringPower: metrics.stirringPower,
      }),
    })

    const createData = await createRes.json()

    assert(
      testName,
      createData.success === true,
      '快照创建API调用成功',
      `success: true`,
      `success: ${createData.success}, error: ${createData.error || 'none'}`,
      '后端POST /api/snapshots应返回成功'
    )

    assert(
      testName,
      createData.data?.id !== undefined,
      '创建的快照有有效的ID',
      `id 存在`,
      `id = ${createData.data?.id}`,
      '新创建的快照应返回数据库自增ID'
    )

    const snapshotId = createData.data?.id

    const listRes = await fetch(`${baseUrl}/api/snapshots`)
    const listData = await listRes.json()

    assert(
      testName,
      listData.success === true,
      '快照列表API调用成功',
      `success: true`,
      `success: ${listData.success}, error: ${listData.error || 'none'}`,
      '后端GET /api/snapshots应返回成功'
    )

    assert(
      testName,
      Array.isArray(listData.data) && listData.data.length > 0,
      '快照列表非空',
      `data 为非空数组`,
      `data 类型: ${typeof listData.data}, 长度: ${listData.data?.length || 0}`,
      '数据库中应至少有我们刚创建的快照'
    )

    const foundSnapshot = listData.data.find((s: any) => s.id === snapshotId)

    assert(
      testName,
      foundSnapshot !== undefined,
      '新建快照在列表中存在',
      `列表中存在 id=${snapshotId} 的记录`,
      foundSnapshot ? `找到记录: ${foundSnapshot.name}` : '未找到该快照',
      '刚创建的快照应立即出现在列表中'
    )

    if (foundSnapshot) {
      assert(
        testName,
        foundSnapshot.meniscus_height_diff !== undefined && foundSnapshot.meniscus_height_diff !== null,
        '列表记录包含弯月面高度差字段',
        `meniscus_height_diff 存在且非空`,
        `meniscus_height_diff = ${foundSnapshot.meniscus_height_diff}`,
        '列表API应返回弯月面高度差用于铸坯质量评估'
      )

      assert(
        testName,
        foundSnapshot.stirring_power !== undefined && foundSnapshot.stirring_power !== null,
        '列表记录包含搅拌功率字段',
        `stirring_power 存在且非空`,
        `stirring_power = ${foundSnapshot.stirring_power}`,
        '列表API应返回搅拌功率用于工艺优化'
      )

      assert(
        testName,
        typeof foundSnapshot.meniscus_height_diff === 'number' && foundSnapshot.meniscus_height_diff > 0,
        '弯月面高度差为正数值',
        `meniscus_height_diff > 0`,
        `类型: ${typeof foundSnapshot.meniscus_height_diff}, 值: ${foundSnapshot.meniscus_height_diff}`,
        '数值应大于0，单位mm，反映液面波动幅度'
      )

      assert(
        testName,
        typeof foundSnapshot.stirring_power === 'number' && foundSnapshot.stirring_power > 0,
        '搅拌功率为正数值',
        `stirring_power > 0`,
        `类型: ${typeof foundSnapshot.stirring_power}, 值: ${foundSnapshot.stirring_power}`,
        '功率应为正值，单位kW/m³'
      )

      assert(
        testName,
        foundSnapshot.meniscus_height_diff >= 0.1 && foundSnapshot.meniscus_height_diff <= 20,
        '弯月面高度差在合理范围',
        `0.1 mm ≤ Δh ≤ 20 mm`,
        `Δh = ${foundSnapshot.meniscus_height_diff.toFixed(3)} mm`,
        '实际连铸中弯月面波动一般在0.5-10mm范围'
      )
    }

    const detailRes = await fetch(`${baseUrl}/api/snapshots/${snapshotId}`)
    const detailData = await detailRes.json()

    assert(
      testName,
      detailData.success === true,
      '快照详情API调用成功',
      `success: true`,
      `success: ${detailData.success}, error: ${detailData.error || 'none'}`,
      '后端GET /api/snapshots/:id应返回成功'
    )

    const detail = detailData.data

    assert(
      testName,
      detail?.meniscus_profile !== undefined && detail?.meniscus_profile !== null,
      '详情包含meniscus_profile序列化字段',
      `meniscus_profile 存在`,
      `字段存在: ${detail?.meniscus_profile !== undefined}`,
      '详情API应返回完整的弯月面轮廓序列化数据'
    )

    if (detail?.meniscus_profile) {
      let parsedMeniscus: number[] = []
      let parseSuccess = false
      try {
        parsedMeniscus = JSON.parse(detail.meniscus_profile)
        parseSuccess = true
      } catch (e) {
        parseSuccess = false
      }

      assert(
        testName,
        parseSuccess === true,
        'meniscus_profile可解析为JSON数组',
        `JSON解析成功，类型为Array`,
        parseSuccess ? `解析成功，类型: ${typeof parsedMeniscus}` : `解析失败`,
        '字段存储的是JSON字符串，应能正确解析'
      )

      assert(
        testName,
        Array.isArray(parsedMeniscus) && parsedMeniscus.length >= 24,
        'meniscus_profile解析后为长度≥24的数组',
        `长度 ≥ 24`,
        `实际长度 = ${parsedMeniscus.length}`,
        '弯月面轮廓由多个采样点组成，点数应足够描述波动'
      )

      assert(
        testName,
        parsedMeniscus.every(v => typeof v === 'number' && !isNaN(v)),
        'meniscus_profile所有元素为有效数值',
        `所有元素为有效数字`,
        `第一个元素: ${parsedMeniscus[0]}, 最后一个: ${parsedMeniscus[parsedMeniscus.length - 1]}`,
        '数据应是完整的数值数组'
      )

      const restoredMin = Math.min(...parsedMeniscus)
      const restoredMax = Math.max(...parsedMeniscus)
      const restoredDiff = restoredMax - restoredMin

      const originalDiff = metrics.meniscusHeightDiff / 1000

      assert(
        testName,
        Math.abs(restoredDiff - originalDiff) < 1e-9,
        'meniscus_profile计算的高度差与存储值一致',
        `Δh_profile ≈ Δh_stored (误差 < 1e-9)`,
        `Δh_profile = ${restoredDiff.toFixed(10)}, Δh_stored = ${originalDiff.toFixed(10)}, 误差 = ${Math.abs(restoredDiff - originalDiff).toExponential(2)}`,
        '序列化存储的数值应与原始计算完全一致'
      )

      assert(
        testName,
        Math.abs(restoredDiff * 1000 - detail.meniscus_height_diff) < 1e-6,
        'meniscus_profile高度差(mm)与存储的meniscus_height_diff一致',
        `max(profile)-min(profile) == meniscus_height_diff`,
        `profile计算: ${(restoredDiff * 1000).toFixed(6)} mm, 存储值: ${detail.meniscus_height_diff.toFixed(6)} mm`,
        '存储的聚合指标应与从完整轮廓计算的值一致'
      )

      const isSymmetric = (() => {
        const n = parsedMeniscus.length
        let sum = 0
        for (let i = 0; i < n; i++) {
          sum += parsedMeniscus[i]
        }
        const mean = sum / n
        return Math.abs(mean) < 0.001
      })()

      assert(
        testName,
        isSymmetric,
        'meniscus_profile均值接近0（对称波动）',
        `|mean(h)| < 0.001`,
        `mean = ${parsedMeniscus.reduce((s, v) => s + v, 0) / parsedMeniscus.length.toExponential(2)}`,
        '弯月面围绕基准面波动，均值应接近0'
      )

      const maxAbs = Math.max(...parsedMeniscus.map(Math.abs))
      assert(
        testName,
        maxAbs > 0,
        'meniscus_profile有非零波动幅度',
        `max(|h|) > 0`,
        `max(|h|) = ${maxAbs.toFixed(6)}`,
        '弯月面应有实际波动，不应全为0'
      )
    }

    if (detail?.velocity_field) {
      let parsedVel: any[][] = []
      let parseSuccess = false
      try {
        parsedVel = JSON.parse(detail.velocity_field)
        parseSuccess = true
      } catch (e) {
        parseSuccess = false
      }

      assert(
        testName,
        parseSuccess === true,
        'velocity_field可解析为JSON二维数组',
        `JSON解析成功，类型为Array<Array>`,
        parseSuccess ? `解析成功` : `解析失败`,
        '流场数据应能正确反序列化'
      )

      assert(
        testName,
        Array.isArray(parsedVel) && parsedVel.length === GRID_ROWS,
        `velocity_field行数为${GRID_ROWS}`,
        `行数 = ${GRID_ROWS}`,
        `实际行数 = ${parsedVel.length}`,
        `流场网格固定为${GRID_ROWS}行×${GRID_COLS}列`
      )

      assert(
        testName,
        parsedVel.every((row: any[]) => Array.isArray(row) && row.length === GRID_COLS),
        `velocity_field列数为${GRID_COLS}`,
        `每行有${GRID_COLS}个点`,
        `最小列数=${Math.min(...parsedVel.map((r: any[]) => r.length))}, 最大列数=${Math.max(...parsedVel.map((r: any[]) => r.length))}`,
        `网格列数固定为${GRID_COLS}`
      )

      const hasRequiredFields = parsedVel.every((row: any[]) =>
        row.every((cell: any) =>
          cell.vx !== undefined && cell.vy !== undefined &&
          cell.fx !== undefined && cell.fy !== undefined &&
          cell.x !== undefined && cell.y !== undefined &&
          cell.speed !== undefined && cell.forceMag !== undefined
        )
      )

      assert(
        testName,
        hasRequiredFields,
        'velocity_field每个点包含8个完整字段',
        `{x,y,vx,vy,fx,fy,speed,forceMag} 全部存在`,
        hasRequiredFields ? '所有字段完整' : '存在缺失字段',
        '快照应包含完整的流场数据用于后续分析'
      )
    }

    const deleteRes = await fetch(`${baseUrl}/api/snapshots/${snapshotId}`, { method: 'DELETE' })
    const deleteData = await deleteRes.json()

    assert(
      testName,
      deleteData.success === true,
      '测试快照清理删除成功',
      `DELETE 成功`,
      `success: ${deleteData.success}`,
      '测试完成后清理测试数据'
    )

  } catch (error: any) {
    assert(
      testName,
      false,
      '后端API连接测试',
      `API正常可访问`,
      `错误: ${error?.message || error}`,
      '请确认后端服务在端口3001运行'
    )
  }
}

async function runAllTests() {
  console.log('\n开始运行测试...\n')

  try {
    console.log('[1/3] 执行测试1: 频率响应...')
    await test1_FrequencyResponse()
    console.log('  ✓ 测试1完成\n')

    console.log('[2/3] 执行测试2: 电流响应...')
    await test2_CurrentResponse()
    console.log('  ✓ 测试2完成\n')

    console.log('[3/3] 执行测试3: 后端数据完整性...')
    await test3_BackendMeniscusData()
    console.log('  ✓ 测试3完成\n')
  } catch (e: any) {
    console.error('测试执行异常:', e?.message || e)
    process.exit(1)
  }

  printResults()
}

runAllTests()
