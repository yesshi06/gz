import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { fetchValuationSummary } from '../api/client'
import type { ValuationSummaryResponse } from '../types'
import StepBar from '../components/layout/StepBar'
import Loading from '../components/common/Loading'
import PieChart from '../components/charts/PieChart'
import LineChart from '../components/charts/LineChart'
import BarChart from '../components/charts/BarChart'

// ===== Mock Data =====
const MOCK_SUMMARY: ValuationSummaryResponse = {
  company_id: 'comp_001',
  company_name: '字节跳动',
  valuation_center: 28000000,
  valuation_range_low: 20000000,
  valuation_range_high: 38400000,
  methods_summary: [
    { method_name: 'pe_comparable', display_name: 'PE 可比法', valuation_low: 24000000, valuation_mid: 27000000, valuation_high: 34000000, valuation_range: '2.4万亿 ~ 3.4万亿', weight: 40 },
    { method_name: 'dcf', display_name: 'DCF 法', valuation_low: 20000000, valuation_mid: 25000000, valuation_high: 30000000, valuation_range: '2.0万亿 ~ 3.0万亿', weight: 35 },
    { method_name: 'pb', display_name: 'P/B 法', valuation_low: 25600000, valuation_mid: 32000000, valuation_high: 38400000, valuation_range: '2.56万亿 ~ 3.84万亿', weight: 25 },
  ],
  ai_recommendation: {
    recommended_method: 'pe_comparable',
    reason: '目标公司处于成熟期互联网行业，盈利稳定，PE可比法最能反映市场对该行业的估值共识',
    summary: '综合三种估值方法，字节跳动估值中枢约2.8万亿元。考虑到公司盈利能力稳定且可比公司样本充足，PE可比法最具参考价值。DCF法受折现率假设影响较大，P/B法因轻资产属性偏高，建议以PE法为锚。',
    confidence: 82,
  },
  sensitivity_analysis: {
    discount_rates: [8, 9, 10, 11, 12, 13, 14],
    scenarios: [
      { growth_rate: 3, valuations: [3.10, 2.85, 2.60, 2.40, 2.22, 2.08, 1.95] },
      { growth_rate: 5, valuations: [3.50, 3.15, 2.85, 2.60, 2.40, 2.22, 2.08] },
      { growth_rate: 7, valuations: [4.10, 3.60, 3.20, 2.88, 2.62, 2.40, 2.22] },
    ],
  },
  confidence_scores: [
    { method_name: 'pe_comparable', display_name: 'PE 可比法', data_quality: 90, method_applicability: 85, sample_sufficiency: 88 },
    { method_name: 'dcf', display_name: 'DCF 法', data_quality: 75, method_applicability: 80, sample_sufficiency: 70 },
    { method_name: 'pb', display_name: 'P/B 法', data_quality: 70, method_applicability: 60, sample_sufficiency: 72 },
  ],
}

function formatBigMoney(v: number): string {
  if (v >= 10000000) return (v / 10000000).toFixed(1) + '万亿'
  if (v >= 10000) return (v / 10000).toFixed(0) + '亿'
  if (v >= 1000) return (v / 1000).toFixed(1) + '千万'
  return v.toLocaleString() + '万'
}

export default function Results() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const [data, setData] = useState<ValuationSummaryResponse>(MOCK_SUMMARY)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!id) return
    setLoading(true)
    fetchValuationSummary(id)
      .then(d => setData(d))
      .catch(() => { /* use mock */ })
      .finally(() => setLoading(false))
  }, [id])

  const handleExportJSON = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `valuation_summary_${data.company_id}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  if (loading) return <Loading />

  const { methods_summary, ai_recommendation, sensitivity_analysis, confidence_scores } = data
  const recommendedMethod = methods_summary.find(
    m => m.display_name === ai_recommendation.recommended_method || m.method_name === ai_recommendation.recommended_method
  )

  return (
    <div>
      <h1 className="page-title">估值结果综合展示</h1>
      <p className="page-desc">{data.company_name} — 多方法估值汇总与 AI 推荐</p>
      <StepBar current={5} />

      {/* Valuation Center Big Number */}
      <div className="card" style={{ textAlign: 'center', padding: '32px 24px', marginBottom: 20 }}>
        <div style={{ fontSize: 14, color: 'var(--text2)', marginBottom: 8 }}>估值中枢</div>
        <div style={{ fontSize: 48, fontWeight: 700, color: 'var(--primary)', lineHeight: 1.2 }}>
          {formatBigMoney(data.valuation_center)}
        </div>
        <div style={{ fontSize: 16, color: 'var(--text2)', marginTop: 8 }}>
          区间: {formatBigMoney(data.valuation_range_low)} ~ {formatBigMoney(data.valuation_range_high)}
        </div>
      </div>

      {/* Methods Summary Table */}
      <div className="card">
        <div className="card-title"><span className="dot" />各方法估值摘要</div>
        <div className="table-responsive">
        <table aria-label="各方法估值摘要">
          <thead>
            <tr><th scope="col">方法名称</th><th scope="col">估值区间</th><th scope="col">估值中位数</th><th scope="col">权重</th></tr>
          </thead>
          <tbody>
            {methods_summary.map(m => {
              const isRecommended = recommendedMethod?.method_name === m.method_name
              return (
                <tr key={m.method_name} style={isRecommended ? { background: 'var(--primary-light)' } : undefined}>
                  <td>
                    <strong>{m.display_name}</strong>
                    {isRecommended && <span className="badge badge-green" style={{ marginLeft: 8 }}>推荐</span>}
                  </td>
                  <td>{m.valuation_range}</td>
                  <td style={{ fontWeight: 600 }}>{formatBigMoney(m.valuation_mid)}</td>
                  <td>
                    <span className="badge badge-blue">{m.weight}%</span>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        </div>
      </div>

      {/* AI Recommendation Card */}
      <div className="ai-card" style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
          <span style={{ fontSize: 20 }}>🤖</span>
          <span style={{ fontSize: 16, fontWeight: 700 }}>AI 推荐：{recommendedMethod?.display_name ?? ai_recommendation.recommended_method}</span>
          <span className="badge badge-green" style={{ marginLeft: 8 }}>
            置信度 {ai_recommendation.confidence}%
          </span>
        </div>
        {/* Confidence Progress Bar */}
        <div style={{ background: '#C7D2FE', borderRadius: 8, height: 8, marginBottom: 12, overflow: 'hidden' }}>
          <div style={{
            width: `${ai_recommendation.confidence}%`,
            height: '100%',
            background: 'var(--primary)',
            borderRadius: 8,
            transition: 'width .5s',
          }} />
        </div>
        <p style={{ fontSize: 14, color: 'var(--text)', marginBottom: 8 }}>
          <strong>推荐理由：</strong>{ai_recommendation.reason}
        </p>
        <p style={{ fontSize: 14, color: 'var(--text2)', lineHeight: 1.7 }}>
          {ai_recommendation.summary}
        </p>
      </div>

      {/* Charts Row: Pie + Sensitivity */}
      <div className="grid-2">
        {/* Method Weight Pie */}
        <div className="card">
          <div className="card-title"><span className="dot" />方法权重分布</div>
          <div role="img" aria-label="方法权重分布饼图">
          <PieChart
            labels={methods_summary.map(m => m.display_name)}
            data={methods_summary.map(m => m.weight)}
            colors={['#4F6BF6', '#22C55E', '#F59E0B']}
            doughnut
            height={280}
          />
          </div>
        </div>

        {/* Sensitivity Analysis Line Chart */}
        <div className="card">
          <div className="card-title"><span className="dot" />敏感性分析（折现率 × 增长率）</div>
          <div role="img" aria-label="敏感性分析折线图">
          <LineChart
            labels={sensitivity_analysis.discount_rates.map(r => r + '%')}
            datasets={sensitivity_analysis.scenarios.map((s, i) => ({
              label: `增长率 ${s.growth_rate}%`,
              data: s.valuations,
              borderColor: ['#4F6BF6', '#22C55E', '#F59E0B'][i % 3],
              backgroundColor: ['rgba(79,107,246,0.15)', 'rgba(34,197,94,0.15)', 'rgba(245,158,11,0.15)'][i % 3],
              fill: false,
            }))}
            height={280}
            yTickCallback={(v) => v + '万亿'}
          />
          </div>
        </div>
      </div>

      {/* Confidence Scores Grouped Bar */}
      <div className="card">
        <div className="card-title"><span className="dot" />可信度评分（各方法三维度）</div>
        <div role="img" aria-label="可信度评分柱状图">
        <BarChart
          labels={confidence_scores.map(c => c.display_name)}
          datasets={[
            {
              label: '数据质量',
              data: confidence_scores.map(c => c.data_quality),
              backgroundColor: 'rgba(79,107,246,0.7)',
              borderColor: '#4F6BF6',
            },
            {
              label: '方法适用性',
              data: confidence_scores.map(c => c.method_applicability),
              backgroundColor: 'rgba(34,197,94,0.7)',
              borderColor: '#22C55E',
            },
            {
              label: '样本充足度',
              data: confidence_scores.map(c => c.sample_sufficiency),
              backgroundColor: 'rgba(245,158,11,0.7)',
              borderColor: '#F59E0B',
            },
          ]}
          height={280}
          showLegend
        />
        </div>
      </div>

      {/* Action Buttons */}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 12 }}>
        <button className="btn btn-secondary" onClick={() => navigate('/')} aria-label="返回公司列表">
          返回公司列表
        </button>
        <button className="btn btn-outline" onClick={() => navigate(`/companies/${id}/valuation`)} aria-label="调整参数重新估值">
          调整参数重新估值
        </button>
        <button className="btn btn-primary" onClick={handleExportJSON} aria-label="导出报告JSON">
          导出报告 (JSON)
        </button>
      </div>
    </div>
  )
}
