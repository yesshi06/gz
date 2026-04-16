import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { runValuation, fetchValuationMethods } from '../api/client'
import type { ValuationMethodsResponse } from '../types'
import StepBar from '../components/layout/StepBar'
import StatCard from '../components/common/StatCard'
import Loading from '../components/common/Loading'
import ErrorState from '../components/common/ErrorState'
import BarChart from '../components/charts/BarChart'
import BubbleChart from '../components/charts/BubbleChart'

// ===== Mock Data =====
const MOCK_METHODS: ValuationMethodsResponse = {
  company_id: 'comp_001',
  company_name: '字节跳动',
  target_net_profit: 1200000,
  target_net_assets: 8000000,
  comparable_count: 4,
  methods: [
    {
      method_name: 'pe_comparable',
      display_name: 'PE 可比法',
      valuation_low: 24000000,
      valuation_mid: 27000000,
      valuation_high: 34000000,
      params: {
        comparable_pe_median: 22.5,
        comparable_pe_range: [18.0, 28.3],
        comparable_companies: ['腾讯控股', '快手科技', '哔哩哔哩', 'Meta Platforms'],
      },
      calculation_detail: '取4家可比公司PE中位数22.5，乘以目标公司净利润1,200,000万元，得估值27,000,000万元',
    },
    {
      method_name: 'dcf',
      display_name: 'DCF 现金流折现法',
      valuation_low: 20000000,
      valuation_mid: 25000000,
      valuation_high: 30000000,
      params: {
        discount_rate: 0.10,
        growth_rate: 0.05,
        projection_years: 5,
        base_cashflow: 1500000,
      },
      calculation_detail: '基于经营现金流1,500,000万元，5年预测期，折现率10%，永续增长率5%',
    },
    {
      method_name: 'pb',
      display_name: 'P/B 市净率法',
      valuation_low: 25600000,
      valuation_mid: 32000000,
      valuation_high: 38400000,
      params: {
        comparable_pb_median: 4.0,
        comparable_pb_range: [2.1, 6.5],
      },
      calculation_detail: '取可比公司PB中位数4.0，乘以目标公司净资产8,000,000万元，得估值32,000,000万元',
    },
  ],
  dcf_projection: {
    base_cashflow: 1500000,
    discount_rate: 0.10,
    growth_rate: 0.05,
    projection_years: 5,
    yearly_cashflows: [
      { year: '2026E', projected: 1575000, discounted: 1431818 },
      { year: '2027E', projected: 1653750, discounted: 1368760 },
      { year: '2028E', projected: 1736438, discounted: 1308728 },
      { year: '2029E', projected: 1823259, discounted: 1251598 },
      { year: '2030E', projected: 1914422, discounted: 1197227 },
    ],
    terminal_value: 38288448,
    terminal_value_discounted: 23775000,
  },
  comparable_scatter: [
    { name: '腾讯控股', pe: 22.5, pb: 4.8, revenue: 55000000 },
    { name: '快手科技', pe: 28.3, pb: 3.2, revenue: 11000000 },
    { name: '哔哩哔哩', pe: 35.2, pb: 2.1, revenue: 6500000 },
    { name: 'Meta Platforms', pe: 18.8, pb: 6.5, revenue: 134000000 },
  ],
}

const METHOD_COLORS: Record<string, string> = {
  pe_comparable: '#4F6BF6',
  dcf: '#22C55E',
  pb: '#F59E0B',
}

function formatBigMoney(v: number): string {
  if (v >= 10000000) return (v / 10000000).toFixed(1) + '万亿'
  if (v >= 10000) return (v / 10000).toFixed(0) + '亿'
  if (v >= 1000) return (v / 1000).toFixed(1) + '千万'
  return v.toLocaleString() + '万'
}

function wanFormat(v: number | string): string {
  const n = Number(v)
  if (isNaN(n)) return String(v)
  if (n >= 10000000) return (n / 10000000).toFixed(1) + '万亿'
  if (n >= 10000) return (n / 10000).toFixed(0) + '亿'
  return n.toLocaleString()
}

// 友好显示 DCF 参数
const PARAM_LABELS: Record<string, string> = {
  discount_rate: '折现率',
  growth_rate: '永续增长率',
  projection_years: '预测年数',
  base_cashflow: '基础现金流',
  comparable_pe_median: 'PE 中位数',
  comparable_pe_range: 'PE 区间',
  comparable_pb_median: 'PB 中位数',
  comparable_pb_range: 'PB 区间',
  comparable_companies: '可比公司',
}

function formatParamValue(key: string, v: unknown): string {
  if (Array.isArray(v)) {
    if (typeof v[0] === 'string') return v.join('、')
    return v.join(' ~ ')
  }
  if (typeof v === 'number') {
    if (key === 'discount_rate' || key === 'growth_rate') return (v * 100).toFixed(0) + '%'
    if (key === 'base_cashflow') return formatBigMoney(v)
  }
  return String(v)
}

export default function Valuation() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const [data, setData] = useState<ValuationMethodsResponse>(MOCK_METHODS)
  const [loading, setLoading] = useState(true)

  // DCF params
  const [discountRate, setDiscountRate] = useState(0.10)
  const [growthRate, setGrowthRate] = useState(0.05)
  const [projectionYears, setProjectionYears] = useState(5)
  const [recalculating, setRecalculating] = useState(false)
  const [dcfErrors, setDcfErrors] = useState<{ discountRate?: string; growthRate?: string; projectionYears?: string }>({})
  const [apiError, setApiError] = useState('')

  useEffect(() => {
    if (!id) return
    setLoading(true)
    setApiError('')
    runValuation(id)
      .then(() => fetchValuationMethods(id))
      .then(d => {
        setData(d)
        // Sync DCF params
        const dcfMethod = d.methods.find(m => m.method_name === 'dcf')
        if (dcfMethod) {
          setDiscountRate((dcfMethod.params.discount_rate as number) || 0.10)
          setGrowthRate((dcfMethod.params.growth_rate as number) || 0.05)
          setProjectionYears((dcfMethod.params.projection_years as number) || 5)
        }
      })
      .catch(() => { /* use mock */ })
      .finally(() => setLoading(false))
  }, [id])

  const validateDcf = (): boolean => {
    const errors: typeof dcfErrors = {}
    if (discountRate < 0.01 || discountRate > 0.30) errors.discountRate = '折现率范围: 0.01 ~ 0.30'
    if (growthRate < 0 || growthRate > 0.15) errors.growthRate = '增长率范围: 0 ~ 0.15'
    if (projectionYears < 3 || projectionYears > 10 || !Number.isInteger(projectionYears)) errors.projectionYears = '预测年数范围: 3 ~ 10 (整数)'
    setDcfErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleRecalculate = async () => {
    if (!id) return
    if (!validateDcf()) return
    setRecalculating(true)
    setApiError('')
    try {
      await runValuation(id, {
        dcf_discount_rate: discountRate,
        dcf_growth_rate: growthRate,
        dcf_projection_years: projectionYears,
      })
      const d = await fetchValuationMethods(id)
      setData(d)
    } catch {
      setApiError('计算失败，请检查参数后重试')
    }
    setRecalculating(false)
  }

  if (loading) return <Loading />
  if (apiError && !data) return <ErrorState message={apiError} />

  const { methods, dcf_projection, comparable_scatter } = data

  return (
    <div>
      <h1 className="page-title">多方法估值分析</h1>
      <p className="page-desc">基于已确认可比公司，并行运行 PE 可比法、DCF 法、P/B 法</p>
      <StepBar current={4} />

      {apiError && (
        <div style={{ background: '#FEE2E2', border: '1px solid #FECACA', borderRadius: 8, padding: '12px 16px', marginBottom: 16, color: '#DC2626', fontSize: 14 }}>
          ⚠️ {apiError}
        </div>
      )}

      {/* Target Company Info Cards */}
      <div className="grid-4" style={{ marginBottom: 20 }}>
        <StatCard label="目标公司" value={data.company_name} />
        <StatCard label="净利润（万元）" value={formatBigMoney(data.target_net_profit)} />
        <StatCard label="净资产（万元）" value={formatBigMoney(data.target_net_assets)} />
        <StatCard label="可比公司数量" value={data.comparable_count} sub="已确认" />
      </div>

      {/* Three Valuation Method Cards */}
      <div className="grid-3" style={{ marginBottom: 20 }}>
        {methods.map(m => {
          const color = METHOD_COLORS[m.method_name] || '#4F6BF6'
          const isDCF = m.method_name === 'dcf'

          return (
            <div key={m.method_name} className="card" style={{ borderTop: `4px solid ${color}` }}>
              <div className="card-title">
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: color, display: 'inline-block' }} />
                {m.display_name}
              </div>

              {/* Valuation Range */}
              <div style={{ textAlign: 'center', margin: '12px 0' }}>
                <div style={{ fontSize: 12, color: 'var(--text2)', marginBottom: 4 }}>估值区间</div>
                <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'center', gap: 8 }}>
                  <span style={{ fontSize: 14, color: 'var(--text2)' }}>{formatBigMoney(m.valuation_low)}</span>
                  <span style={{ fontSize: 14, color: 'var(--text2)' }}>~</span>
                  <span style={{ fontSize: 28, fontWeight: 700, color }}>{formatBigMoney(m.valuation_mid)}</span>
                  <span style={{ fontSize: 14, color: 'var(--text2)' }}>~</span>
                  <span style={{ fontSize: 14, color: 'var(--text2)' }}>{formatBigMoney(m.valuation_high)}</span>
                </div>
              </div>

              {/* Params */}
              <div style={{ fontSize: 13, color: 'var(--text2)', marginBottom: 8 }}>
                {Object.entries(m.params).map(([k, v]) => (
                  <div key={k} style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0' }}>
                    <span>{PARAM_LABELS[k] || k}</span>
                    <span style={{ fontWeight: 600, color: 'var(--text)' }}>
                      {formatParamValue(k, v)}
                    </span>
                  </div>
                ))}
              </div>

              {/* Calculation Detail */}
              <div style={{ fontSize: 12, color: 'var(--text2)', borderTop: '1px solid var(--border)', paddingTop: 8, marginTop: 8 }}>
                {m.calculation_detail}
              </div>

              {/* DCF Param Controls */}
              {isDCF && (
                <div style={{ marginTop: 12, padding: 12, background: 'var(--bg)', borderRadius: 8 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>调整 DCF 参数</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <label style={{ fontSize: 13, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
                      折现率
                      <input
                        type="number" step="0.01" min="0.01" max="0.30"
                        value={discountRate}
                        onChange={e => { setDiscountRate(Number(e.target.value)); setDcfErrors(prev => ({ ...prev, discountRate: undefined })) }}
                        className={dcfErrors.discountRate ? 'input-error' : ''}
                        style={{ width: 80, padding: '4px 8px', border: '1px solid var(--border)', borderRadius: 6, fontSize: 13 }}
                        aria-label="折现率"
                        aria-invalid={!!dcfErrors.discountRate}
                      />
                      {dcfErrors.discountRate && <span className="form-error" style={{ width: '100%' }}>{dcfErrors.discountRate}</span>}
                    </label>
                    <label style={{ fontSize: 13, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
                      增长率
                      <input
                        type="number" step="0.01" min="0" max="0.15"
                        value={growthRate}
                        onChange={e => { setGrowthRate(Number(e.target.value)); setDcfErrors(prev => ({ ...prev, growthRate: undefined })) }}
                        className={dcfErrors.growthRate ? 'input-error' : ''}
                        style={{ width: 80, padding: '4px 8px', border: '1px solid var(--border)', borderRadius: 6, fontSize: 13 }}
                        aria-label="增长率"
                        aria-invalid={!!dcfErrors.growthRate}
                      />
                      {dcfErrors.growthRate && <span className="form-error" style={{ width: '100%' }}>{dcfErrors.growthRate}</span>}
                    </label>
                    <label style={{ fontSize: 13, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
                      预测年数
                      <input
                        type="number" step="1" min="3" max="10"
                        value={projectionYears}
                        onChange={e => { setProjectionYears(Number(e.target.value)); setDcfErrors(prev => ({ ...prev, projectionYears: undefined })) }}
                        className={dcfErrors.projectionYears ? 'input-error' : ''}
                        style={{ width: 80, padding: '4px 8px', border: '1px solid var(--border)', borderRadius: 6, fontSize: 13 }}
                        aria-label="预测年数"
                        aria-invalid={!!dcfErrors.projectionYears}
                      />
                      {dcfErrors.projectionYears && <span className="form-error" style={{ width: '100%' }}>{dcfErrors.projectionYears}</span>}
                    </label>
                    <button
                      className="btn btn-primary btn-sm"
                      onClick={handleRecalculate}
                      disabled={recalculating}
                      style={{ marginTop: 4 }}
                    >
                      {recalculating ? <><span className="btn-spinner" />计算中...</> : '重新计算'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>

      {/* Charts Row */}
      <div className="grid-2">
        {/* PE vs PB Scatter */}
        <div className="card">
          <div className="card-title"><span className="dot" />可比公司 PE vs P/B 散点图</div>
          <div role="img" aria-label="可比公司PE与PB散点图">
          {comparable_scatter && comparable_scatter.length > 0 ? (
            <BubbleChart
              points={comparable_scatter.map(s => ({
                label: s.name,
                x: s.pe,
                y: s.pb,
                r: Math.sqrt(s.revenue / 1000000) * 2,
              }))}
              xLabel="PE"
              yLabel="P/B"
              height={300}
            />
          ) : (
            <div style={{ textAlign: 'center', padding: 40, color: 'var(--text2)' }}>暂无散点数据</div>
          )}
          </div>
        </div>

        {/* DCF Cashflow Projection Bar */}
        <div className="card">
          <div className="card-title"><span className="dot" />DCF 现金流预测（预测 vs 折现）</div>
          <div role="img" aria-label="DCF现金流预测柱状图">
          {dcf_projection ? (
            <BarChart
              labels={dcf_projection.yearly_cashflows.map(c => c.year)}
              datasets={[
                {
                  label: '预测现金流',
                  data: dcf_projection.yearly_cashflows.map(c => c.projected),
                  backgroundColor: 'rgba(79,107,246,0.6)',
                  borderColor: '#4F6BF6',
                },
                {
                  label: '折现后现金流',
                  data: dcf_projection.yearly_cashflows.map(c => c.discounted),
                  backgroundColor: 'rgba(34,197,94,0.6)',
                  borderColor: '#22C55E',
                },
              ]}
              height={300}
              showLegend
              yTickCallback={wanFormat}
            />
          ) : (
            <div style={{ textAlign: 'center', padding: 40, color: 'var(--text2)' }}>暂无 DCF 数据</div>
          )}
          </div>
          {dcf_projection && (
            <div style={{ fontSize: 12, color: 'var(--text2)', marginTop: 8, textAlign: 'right' }}>
              终值: {formatBigMoney(dcf_projection.terminal_value)} | 折现终值: {formatBigMoney(dcf_projection.terminal_value_discounted)}
            </div>
          )}
        </div>
      </div>

      {/* Action */}
      <div style={{ textAlign: 'right', marginTop: 8 }}>
        <button className="btn btn-primary" onClick={() => navigate(`/companies/${id}/results`)} aria-label="查看估值结果">
          查看估值结果 →
        </button>
      </div>
    </div>
  )
}
