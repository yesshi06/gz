import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { recommendComparables, searchCandidates, confirmComparables } from '../api/client'
import type { Recommendation, ComparableCompany, RecommendResponse } from '../types'
import StepBar from '../components/layout/StepBar'
import RadarChart from '../components/charts/RadarChart'
import Loading from '../components/common/Loading'
import EmptyState from '../components/common/EmptyState'

// ===== Mock Data =====
const MOCK_RECOMMEND: RecommendResponse = {
  company_id: 'comp_001',
  prompt_summary: '基于字节跳动的行业属性（互联网）、营收规模和业务模式，推荐以下 4 家可比上市公司。',
  recommendations: [
    {
      comparable_id: 'listed_001', name: '腾讯控股', industry: '互联网',
      reason: '同为互联网平台型公司，营收规模相近',
      similarity_score: 0.92,
      similarity_dimensions: { industry: 95, scale: 85, business_model: 80, profitability: 90, growth: 75 },
    },
    {
      comparable_id: 'listed_002', name: '快手科技', industry: '互联网',
      reason: '短视频赛道直接竞争对手',
      similarity_score: 0.88,
      similarity_dimensions: { industry: 98, scale: 60, business_model: 95, profitability: 55, growth: 85 },
    },
    {
      comparable_id: 'listed_003', name: '哔哩哔哩', industry: '互联网',
      reason: '内容平台业务模式相似',
      similarity_score: 0.81,
      similarity_dimensions: { industry: 90, scale: 40, business_model: 85, profitability: 35, growth: 80 },
    },
    {
      comparable_id: 'listed_004', name: 'Meta Platforms', industry: '互联网',
      reason: '全球社交+广告业务对标',
      similarity_score: 0.78,
      similarity_dimensions: { industry: 70, scale: 95, business_model: 75, profitability: 95, growth: 70 },
    },
  ],
}

const MOCK_COMPARABLES: ComparableCompany[] = [
  { comparable_id: 'listed_001', name: '腾讯控股', industry: '互联网', stock_price: 380, pe: 22.5, pb: 4.8, net_profit: 12500000, net_assets: 5800000, revenue: 55000000 },
  { comparable_id: 'listed_002', name: '快手科技', industry: '互联网', stock_price: 55, pe: 28.3, pb: 3.2, net_profit: 800000, net_assets: 950000, revenue: 11000000 },
  { comparable_id: 'listed_003', name: '哔哩哔哩', industry: '互联网', stock_price: 18.5, pe: 35.2, pb: 2.1, net_profit: 250000, net_assets: 420000, revenue: 6500000 },
  { comparable_id: 'listed_004', name: 'Meta Platforms', industry: '互联网', stock_price: 520, pe: 18.8, pb: 6.5, net_profit: 39000000, net_assets: 12000000, revenue: 134000000 },
]

const MOCK_CANDIDATES = [
  { comparable_id: 'listed_005', name: '微博', industry: '互联网', stock_price: 72, pe: 19.6, pb: 2.8, market_hint: '美股' },
  { comparable_id: 'listed_006', name: '知乎', industry: '互联网', stock_price: 14.2, pe: null as number | null, pb: 1.6, market_hint: '美股' },
  { comparable_id: 'listed_007', name: '百度', industry: '互联网', stock_price: 128, pe: 14.2, pb: 1.5, market_hint: '美股' },
  { comparable_id: 'listed_008', name: '网易', industry: '游戏', stock_price: 95, pe: 16.8, pb: 3.1, market_hint: '美股' },
]

function formatValue(v: number): string {
  if (v >= 100000000) return (v / 100000000).toFixed(1) + '亿'
  if (v >= 10000) return (v / 10000).toFixed(0) + '万'
  return v.toLocaleString()
}

const RADAR_LABELS = ['行业', '规模', '业务模式', '盈利能力', '增长趋势']
const RADAR_COLORS = ['#4F6BF6', '#22C55E', '#F59E0B', '#EF4444', '#8B5CF6', '#06B6D4']

export default function Comparables() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const [loading, setLoading] = useState(true)
  const [promptSummary, setPromptSummary] = useState('')
  const [recommendations, setRecommendations] = useState<Recommendation[]>([])
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [confirmedComparables, setConfirmedComparables] = useState<ComparableCompany[]>([])

  // Manual search state
  const [searchKeyword, setSearchKeyword] = useState('')
  const [searchIndustry, setSearchIndustry] = useState('')
  const [candidates, setCandidates] = useState<{ comparable_id: string; name: string; industry: string; stock_price?: number; pe?: number | null; pb?: number; market_hint?: string }[]>([])
  const [confirming, setConfirming] = useState(false)

  // Load AI recommendations
  useEffect(() => {
    if (!id) return
    setLoading(true)
    recommendComparables(id)
      .then(data => {
        setPromptSummary(data.prompt_summary)
        setRecommendations(data.recommendations)
        setSelectedIds(new Set(data.recommendations.map(r => r.comparable_id)))
        // Build confirmed comparables from mock
        setConfirmedComparables(MOCK_COMPARABLES.filter(c =>
          data.recommendations.some(r => r.comparable_id === c.comparable_id)
        ))
      })
      .catch(() => {
        setPromptSummary(MOCK_RECOMMEND.prompt_summary)
        setRecommendations(MOCK_RECOMMEND.recommendations)
        setSelectedIds(new Set(MOCK_RECOMMEND.recommendations.map(r => r.comparable_id)))
        setConfirmedComparables(MOCK_COMPARABLES)
      })
      .finally(() => setLoading(false))
  }, [id])

  const toggleSelect = (cid: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev)
      if (next.has(cid)) next.delete(cid)
      else next.add(cid)
      return next
    })
  }

  const handleSearch = useCallback(async () => {
    if (!id) return
    try {
      const data = await searchCandidates(id, {
        keyword: searchKeyword || undefined,
        industry: searchIndustry || undefined,
        limit: 20,
      })
      setCandidates(data.candidates)
    } catch {
      // Use mock candidates, filter by keyword/industry
      const filtered = MOCK_CANDIDATES.filter(c => {
        const matchKeyword = !searchKeyword || c.name.includes(searchKeyword)
        const matchIndustry = !searchIndustry || c.industry === searchIndustry
        return matchKeyword && matchIndustry
      })
      setCandidates(filtered)
    }
  }, [id, searchKeyword, searchIndustry])

  const addCandidate = (c: { comparable_id: string; name: string; industry: string; stock_price?: number; pe?: number | null; pb?: number; market_hint?: string }) => {
    if (selectedIds.has(c.comparable_id)) return
    setSelectedIds(prev => new Set(prev).add(c.comparable_id))
    // Add to confirmed comparables if not there
    if (!confirmedComparables.find(cc => cc.comparable_id === c.comparable_id)) {
      setConfirmedComparables(prev => [...prev, {
        comparable_id: c.comparable_id,
        name: c.name,
        industry: c.industry,
        stock_price: c.stock_price || 0,
        pe: c.pe || 0,
        pb: c.pb || 0,
        net_profit: 0,
        net_assets: 0,
        revenue: 0,
      }])
    }
  }

  const removeComparable = (cid: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev)
      next.delete(cid)
      return next
    })
    setConfirmedComparables(prev => prev.filter(c => c.comparable_id !== cid))
  }

  const handleConfirm = async () => {
    if (!id || selectedIds.size === 0) return
    setConfirming(true)
    try {
      await confirmComparables(id, Array.from(selectedIds))
    } catch {
      // continue in mock mode
    }
    setConfirming(false)
    navigate(`/companies/${id}/valuation`)
  }

  // Selected recommendations for radar chart
  const selectedRecs = recommendations.filter(r => selectedIds.has(r.comparable_id))

  if (loading) return <Loading />

  return (
    <div>
      <h1 className="page-title">可比公司 — AI 推荐与确认</h1>
      <p className="page-desc">系统基于行业、规模、业务模式推荐 4~6 家可比公司，您可勾选确认或手动增删</p>
      <StepBar current={3} />

      {/* AI Recommendations */}
      <div className="ai-card" style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
          <span style={{ fontSize: 20 }}>🤖</span>
          <span style={{ fontSize: 16, fontWeight: 700 }}>AI 智能推荐</span>
        </div>
        <p style={{ color: 'var(--text2)', fontSize: 14, marginBottom: 16 }}>{promptSummary}</p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 16 }}>
          {recommendations.map(rec => {
            const checked = selectedIds.has(rec.comparable_id)
            return (
              <div
                key={rec.comparable_id}
                style={{
                  background: '#fff',
                  borderRadius: 'var(--radius)',
                  padding: 16,
                  border: checked ? '2px solid var(--primary)' : '2px solid var(--border)',
                  cursor: 'pointer',
                  transition: '.2s',
                }}
                onClick={() => toggleSelect(rec.comparable_id)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <div>
                    <strong>{rec.name}</strong>
                    <span className="badge badge-blue" style={{ marginLeft: 8 }}>{rec.industry}</span>
                  </div>
                  <input type="checkbox" checked={checked} onChange={() => toggleSelect(rec.comparable_id)} style={{ width: 18, height: 18, accentColor: 'var(--primary)' }} aria-label={`选择${rec.name}`} />
                </div>
                <p style={{ fontSize: 13, color: 'var(--text2)', marginBottom: 8 }}>{rec.reason}</p>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div style={{
                    background: 'var(--primary-light)',
                    color: 'var(--primary)',
                    borderRadius: 20,
                    padding: '2px 12px',
                    fontSize: 13,
                    fontWeight: 700,
                  }}>
                    相似度 {(rec.similarity_score * 100).toFixed(0)}%
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Radar Chart + Manual Search */}
      <div className="grid-2">
        <div className="card">
          <div className="card-title"><span className="dot" />相似度雷达图</div>
          <div role="img" aria-label="可比公司相似度雷达图">
          {selectedRecs.length > 0 ? (
            <RadarChart
              labels={RADAR_LABELS}
              datasets={selectedRecs.map((r, i) => ({
                label: r.name,
                data: [
                  r.similarity_dimensions.industry,
                  r.similarity_dimensions.scale,
                  r.similarity_dimensions.business_model,
                  r.similarity_dimensions.profitability,
                  r.similarity_dimensions.growth,
                ],
                borderColor: RADAR_COLORS[i % RADAR_COLORS.length],
                backgroundColor: RADAR_COLORS[i % RADAR_COLORS.length] + '20',
              }))}
              height={300}
              max={100}
            />
          ) : (
            <EmptyState message="请勾选推荐公司查看相似度对比" />
          )}
          </div>
        </div>
        <div className="card">
          <div className="card-title"><span className="dot" />手动添加公司</div>
          <div className="search-bar">
            <input
              type="text"
              placeholder="搜索公司名称..."
              value={searchKeyword}
              onChange={e => setSearchKeyword(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleSearch()}
              aria-label="搜索候选公司"
            />
            <select value={searchIndustry} onChange={e => setSearchIndustry(e.target.value)} aria-label="筛选行业">
              <option value="">全部行业</option>
              <option value="互联网">互联网</option>
              <option value="游戏">游戏</option>
              <option value="金融科技">金融科技</option>
              <option value="新能源">新能源</option>
            </select>
            <button className="btn btn-primary btn-sm" onClick={handleSearch} aria-label="搜索候选公司">搜索</button>
          </div>
          {candidates.length > 0 ? (
            <div className="table-responsive">
            <table aria-label="候选可比公司列表">
              <thead>
                <tr><th scope="col">公司名称</th><th scope="col">行业</th><th scope="col">PE</th><th scope="col">操作</th></tr>
              </thead>
              <tbody>
                {candidates.map(c => (
                  <tr key={c.comparable_id}>
                    <td><strong>{c.name}</strong> {c.market_hint && <span className="badge badge-yellow" style={{ marginLeft: 4 }}>{c.market_hint}</span>}</td>
                    <td><span className="badge badge-blue">{c.industry}</span></td>
                    <td>{c.pe != null ? c.pe.toFixed(1) : '-'}</td>
                    <td>
                      {selectedIds.has(c.comparable_id) ? (
                        <span style={{ color: 'var(--success)', fontSize: 13 }}>已添加 ✓</span>
                      ) : (
                        <button className="btn btn-sm btn-outline" onClick={() => addCandidate(c)} aria-label={`添加${c.name}`}>+ 添加</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          ) : (
            <EmptyState message="输入关键词搜索候选公司" />
          )}
        </div>
      </div>

      {/* Selected Comparables Summary Table */}
      <div className="card">
        <div className="card-title">
          <span className="dot" />已选可比公司汇总（{confirmedComparables.filter(c => selectedIds.has(c.comparable_id)).length} 家）
        </div>
        <div className="table-responsive">
        <table aria-label="已选可比公司汇总">
          <thead>
            <tr>
              <th scope="col">公司名称</th><th scope="col">行业</th><th scope="col">股价</th><th scope="col">PE</th><th scope="col">P/B</th>
              <th scope="col">净利润（万元）</th><th scope="col">净资产（万元）</th><th scope="col">营收（万元）</th><th scope="col">操作</th>
            </tr>
          </thead>
          <tbody>
            {confirmedComparables.filter(c => selectedIds.has(c.comparable_id)).map(c => (
              <tr key={c.comparable_id}>
                <td><strong>{c.name}</strong></td>
                <td><span className="badge badge-blue">{c.industry}</span></td>
                <td>{c.stock_price.toFixed(1)}</td>
                <td>{c.pe.toFixed(1)}</td>
                <td>{c.pb.toFixed(1)}</td>
                <td>{formatValue(c.net_profit)}</td>
                <td>{formatValue(c.net_assets)}</td>
                <td>{formatValue(c.revenue)}</td>
                <td>
                  <button className="btn btn-sm btn-secondary" onClick={() => removeComparable(c.comparable_id)} aria-label={`移除${c.name}`}>
                    移除
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      </div>

      {/* Confirm Button */}
      <div style={{ textAlign: 'right', marginTop: 8 }}>
        <button
          className="btn btn-primary"
          disabled={selectedIds.size === 0 || confirming}
          onClick={handleConfirm}
          aria-label="确认可比公司并继续"
        >
          {confirming ? <><span className="btn-spinner" />确认中...</> : '确认可比公司并继续 →'}
        </button>
        {selectedIds.size === 0 && (
          <p style={{ fontSize: 13, color: 'var(--danger)', marginTop: 6 }}>请至少选择 1 家可比公司</p>
        )}
      </div>
    </div>
  )
}
