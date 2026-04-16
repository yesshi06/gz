import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { fetchCompanyDetail, fetchFinancials } from '../api/client'
import type { CompanyDetail as CompanyDetailType, FinancialsResponse } from '../types'
import StepBar from '../components/layout/StepBar'
import StatCard from '../components/common/StatCard'
import Loading from '../components/common/Loading'
import ErrorState from '../components/common/ErrorState'
import BarChart from '../components/charts/BarChart'
import LineChart from '../components/charts/LineChart'
import RadarChart from '../components/charts/RadarChart'

// Mock data
const MOCK_DETAIL: CompanyDetailType = {
  company_id: 'comp_001', name: '字节跳动', industry: '互联网',
  founded_year: 2012, description: '全球领先的内容平台公司', has_financials: true,
  industry_info: {
    avg_pe: 25.3, growth_rate: 12.5, company_count: 34,
    pe_distribution: [
      { range: '<15', count: 3 }, { range: '15-20', count: 5 },
      { range: '20-25', count: 10 }, { range: '25-30', count: 8 },
      { range: '30-35', count: 5 }, { range: '>35', count: 3 },
    ],
  },
}

const MOCK_FINANCIALS: FinancialsResponse = {
  company_id: 'comp_001',
  latest_summary: {
    period: '2025-FY', revenue: 6000000, net_profit: 1200000,
    total_assets: 15000000, net_assets: 8000000, operating_cashflow: 1500000,
    yoy_revenue: 18.0, yoy_net_profit: 22.0, yoy_net_assets: 15.0, summary_note: '稳健增长',
  },
  financials: [
    { period: '2025-FY', revenue: 6000000, net_profit: 1200000, total_assets: 15000000, net_assets: 8000000, operating_cashflow: 1500000 },
    { period: '2024-FY', revenue: 5100000, net_profit: 980000, total_assets: 12800000, net_assets: 6950000, operating_cashflow: 1250000 },
    { period: '2023-FY', revenue: 4200000, net_profit: 750000, total_assets: 10500000, net_assets: 5800000, operating_cashflow: 980000 },
    { period: '2022-FY', revenue: 3500000, net_profit: 520000, total_assets: 8900000, net_assets: 4700000, operating_cashflow: 720000 },
    { period: '2021-FY', revenue: 2800000, net_profit: 350000, total_assets: 7200000, net_assets: 3600000, operating_cashflow: 550000 },
  ],
  ratios: { net_profit_margin: 20.0, roa: 8.0, revenue_growth: 18.0, cashflow_ratio: 25.0, debt_ratio: 47.0 },
  industry_avg_ratios: { net_profit_margin: 15.0, roa: 6.0, revenue_growth: 12.0, cashflow_ratio: 20.0, debt_ratio: 52.0 },
}

function formatValue(v: number): string {
  if (v >= 100000000) return (v / 100000000).toFixed(1) + ' 亿'
  if (v >= 10000) return (v / 10000).toFixed(0) + ' 万'
  return v.toLocaleString()
}

function formatYoy(v: number): string {
  const sign = v >= 0 ? '+' : ''
  return `同比 ${sign}${v.toFixed(1)}%`
}

function wanFormat(v: number | string): string {
  const n = Number(v)
  if (isNaN(n)) return String(v)
  return (n / 10000).toFixed(0) + '万'
}

export default function CompanyDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [detail, setDetail] = useState<CompanyDetailType>(MOCK_DETAIL)
  const [fin, setFin] = useState<FinancialsResponse>(MOCK_FINANCIALS)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!id) return
    setLoading(true)
    Promise.all([fetchCompanyDetail(id), fetchFinancials(id)])
      .then(([d, f]) => { setDetail(d); setFin(f) })
      .catch(() => { /* use mock */ })
      .finally(() => setLoading(false))
  }, [id])

  if (loading) return <Loading />
  if (error) return <ErrorState message={error} />

  const ls = fin.latest_summary
  const periods = [...fin.financials].reverse()
  const labels = periods.map(f => f.period.replace('-FY', ''))

  return (
    <div>
      <h1 className="page-title">{detail.name} — 公司详情</h1>
      <p className="page-desc">查看基本信息、行业概况和财务三表核心数据</p>

      <StepBar current={2} />

      {/* Basic Info + Industry + PE Distribution */}
      <div className="grid-3" style={{ marginBottom: 20 }}>
        <div className="card">
          <div className="card-title"><span className="dot" />基本信息</div>
          <table aria-label="公司基本信息">
            <tbody>
              <tr><td style={{ color: 'var(--text2)' }}>公司名称</td><td><strong>{detail.name}</strong></td></tr>
              <tr><td style={{ color: 'var(--text2)' }}>行业分类</td><td><span className="badge badge-blue">{detail.industry}</span></td></tr>
              <tr><td style={{ color: 'var(--text2)' }}>成立年份</td><td>{detail.founded_year || '-'}</td></tr>
              <tr><td style={{ color: 'var(--text2)' }}>公司简介</td><td>{detail.description || '-'}</td></tr>
              <tr>
                <td style={{ color: 'var(--text2)' }}>财务数据</td>
                <td>
                  <span className={`badge ${detail.has_financials ? 'badge-green' : 'badge-yellow'}`}>
                    {detail.has_financials ? '已导入' : '未导入'}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="card">
          <div className="card-title"><span className="dot" />行业概况</div>
          <div style={{ marginBottom: 12 }}>
            <div className="label">行业平均 PE</div>
            <div style={{ fontSize: 32, fontWeight: 700 }}>
              {detail.industry_info.avg_pe}<span style={{ fontSize: 14, color: 'var(--text2)' }}>x</span>
            </div>
          </div>
          <div style={{ marginBottom: 12 }}>
            <div className="label">行业增速</div>
            <div style={{ fontSize: 32, fontWeight: 700, color: 'var(--success)' }}>
              {detail.industry_info.growth_rate}<span style={{ fontSize: 14 }}>%</span>
            </div>
          </div>
          <div>
            <div className="label">行业公司数量</div>
            <div style={{ fontSize: 32, fontWeight: 700 }}>{detail.industry_info.company_count}</div>
          </div>
        </div>

        <div className="card">
          <div className="card-title"><span className="dot" />行业 PE 分布</div>
          <div role="img" aria-label="行业PE分布柱状图">
          <BarChart
            labels={detail.industry_info.pe_distribution.map(d => d.range)}
            datasets={[{ label: '公司数', data: detail.industry_info.pe_distribution.map(d => d.count) }]}
            height={200}
          />
          </div>
        </div>
      </div>

      {/* Financial Stats Cards */}
      <div className="grid-4" style={{ marginBottom: 20 }}>
        <StatCard label="营收（万元）" value={formatValue(ls.revenue)} sub={formatYoy(ls.yoy_revenue)} />
        <StatCard label="净利润（万元）" value={formatValue(ls.net_profit)} sub={formatYoy(ls.yoy_net_profit)} />
        <StatCard label="总资产（万元）" value={formatValue(ls.total_assets)} sub={ls.summary_note || '稳健增长'} />
        <StatCard label="经营现金流（万元）" value={formatValue(ls.operating_cashflow)} sub={`净资产同比 +${ls.yoy_net_assets}%`} />
      </div>

      {/* Financial Charts Row 1 */}
      <div className="grid-2">
        <div className="card">
          <div className="card-title"><span className="dot" />营收与净利润趋势（近 5 年）</div>
          <div role="img" aria-label="营收与净利润趋势折线图">
          <LineChart
            labels={labels}
            datasets={[
              {
                label: '营收', data: periods.map(f => f.revenue),
                borderColor: '#4F6BF6', backgroundColor: 'rgba(79,107,246,0.15)', fill: true,
              },
              {
                label: '净利润', data: periods.map(f => f.net_profit),
                borderColor: '#22C55E', backgroundColor: 'rgba(34,197,94,0.15)', fill: true,
                yAxisID: 'y1',
              },
            ]}
            height={280}
            dualAxis
            yTickCallback={wanFormat}
            y1TickCallback={wanFormat}
          />
          </div>
        </div>
        <div className="card">
          <div className="card-title"><span className="dot" />总资产与净资产趋势</div>
          <div role="img" aria-label="总资产与净资产趋势折线图">
          <LineChart
            labels={labels}
            datasets={[
              {
                label: '总资产', data: periods.map(f => f.total_assets),
                borderColor: '#4F6BF6', backgroundColor: 'rgba(79,107,246,0.15)', fill: true,
              },
              {
                label: '净资产', data: periods.map(f => f.net_assets),
                borderColor: '#22C55E', backgroundColor: 'rgba(34,197,94,0.15)', fill: true,
              },
            ]}
            height={280}
            yTickCallback={wanFormat}
          />
          </div>
        </div>
      </div>

      {/* Financial Charts Row 2 - Cashflow + Radar */}
      <div className="grid-2">
        <div className="card">
          <div className="card-title"><span className="dot" />经营现金流趋势</div>
          <div role="img" aria-label="经营现金流趋势折线图">
          <LineChart
            labels={labels}
            datasets={[{
              label: '经营现金流', data: periods.map(f => f.operating_cashflow),
              borderColor: '#22C55E', backgroundColor: 'rgba(34,197,94,0.15)',
              fill: true, pointRadius: 5,
            }]}
            height={240}
            showLegend={false}
            yTickCallback={wanFormat}
          />
          </div>
        </div>
        <div className="card">
          <div className="card-title"><span className="dot" />关键财务比率</div>
          <div role="img" aria-label="关键财务比率雷达图，对比公司与行业平均值">
          <RadarChart
            labels={['净利润率', '资产回报率', '营收增速', '现金流比率', '资产负债率']}
            datasets={[
              {
                label: detail.name, data: [
                  fin.ratios.net_profit_margin, fin.ratios.roa,
                  fin.ratios.revenue_growth, fin.ratios.cashflow_ratio, fin.ratios.debt_ratio,
                ],
                borderColor: '#4F6BF6', backgroundColor: 'rgba(79,107,246,0.15)',
              },
              {
                label: '行业平均', data: [
                  fin.industry_avg_ratios.net_profit_margin, fin.industry_avg_ratios.roa,
                  fin.industry_avg_ratios.revenue_growth, fin.industry_avg_ratios.cashflow_ratio,
                  fin.industry_avg_ratios.debt_ratio,
                ],
                borderColor: '#F59E0B', backgroundColor: 'rgba(245,158,11,0.15)',
              },
            ]}
            height={240}
          />
          </div>
        </div>
      </div>

      {/* Financial Table */}
      <div className="card">
        <div className="card-title"><span className="dot" />财务三表核心数据（单位：万元）</div>
        <div className="table-responsive">
        <table aria-label="财务三表核心数据">
          <thead>
            <tr><th scope="col">期间</th><th scope="col">营收</th><th scope="col">净利润</th><th scope="col">总资产</th><th scope="col">净资产</th><th scope="col">经营现金流</th></tr>
          </thead>
          <tbody>
            {fin.financials.map(f => (
              <tr key={f.period}>
                <td>{f.period}</td>
                <td>{f.revenue.toLocaleString()}</td>
                <td>{f.net_profit.toLocaleString()}</td>
                <td>{f.total_assets.toLocaleString()}</td>
                <td>{f.net_assets.toLocaleString()}</td>
                <td>{f.operating_cashflow.toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      </div>

      {/* Action */}
      <div style={{ textAlign: 'right', marginTop: 8 }}>
        <button className="btn btn-primary" onClick={() => navigate(`/companies/${id}/comparables`)} aria-label="下一步：选择可比公司">
          下一步：选择可比公司 →
        </button>
      </div>
    </div>
  )
}
