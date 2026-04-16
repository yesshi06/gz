import { useState, useEffect, useCallback, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { fetchCompanies, fetchStatistics } from '../api/client'
import type { Company, StatisticsResponse } from '../types'
import StatCard from '../components/common/StatCard'
import Loading from '../components/common/Loading'
import ErrorState from '../components/common/ErrorState'
import EmptyState from '../components/common/EmptyState'
import PieChart from '../components/charts/PieChart'
import BarChart from '../components/charts/BarChart'

// Mock data for initial rendering when API is unavailable
const MOCK_COMPANIES: Company[] = [
  { company_id: 'comp_001', name: '字节跳动', industry: '互联网', has_valuation: false },
  { company_id: 'comp_002', name: '米哈游', industry: '游戏', has_valuation: true },
  { company_id: 'comp_003', name: '蚂蚁集团', industry: '金融科技', has_valuation: false },
  { company_id: 'comp_004', name: '大疆创新', industry: '智能硬件', has_valuation: true },
  { company_id: 'comp_005', name: 'SpaceX', industry: '航天', has_valuation: false },
  { company_id: 'comp_006', name: 'Shein', industry: '电商', has_valuation: false },
]

const MOCK_STATS: StatisticsResponse = {
  total_companies: 128, valued_companies: 47, valued_ratio: 36.7,
  total_industries: 12, industry_groups: 6,
  weekly_new_companies: 5, weekly_new_delta: 3,
  industry_distribution: [
    { industry: '互联网', count: 34 }, { industry: '游戏', count: 18 },
    { industry: '新能源', count: 22 }, { industry: '半导体', count: 15 },
    { industry: '医药', count: 12 }, { industry: '金融科技', count: 10 },
    { industry: '智能硬件', count: 8 }, { industry: '其他', count: 9 },
  ],
  valuation_status: { valued: 47, not_valued: 81 },
  industry_avg_pe: [
    { industry: '互联网', avg_pe: 25.3 }, { industry: '游戏', avg_pe: 32.1 },
    { industry: '新能源', avg_pe: 45.6 }, { industry: '半导体', avg_pe: 38.2 },
    { industry: '医药', avg_pe: 28.9 }, { industry: '金融科技', avg_pe: 15.4 },
  ],
}

export default function CompanyList() {
  const navigate = useNavigate()
  const [keyword, setKeyword] = useState('')
  const [industry, setIndustry] = useState('')
  const [page, setPage] = useState(1)
  const pageSize = 20

  const [companies, setCompanies] = useState<Company[]>(MOCK_COMPANIES)
  const [total, setTotal] = useState(MOCK_COMPANIES.length)
  const [stats, setStats] = useState<StatisticsResponse>(MOCK_STATS)
  const [loading, setLoading] = useState(false)
  const [searching, setSearching] = useState(false)
  const [error, setError] = useState('')

  // Debounce timer ref
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const loadData = useCallback(async (searchKeyword?: string) => {
    const kw = searchKeyword ?? keyword
    setLoading(true)
    setSearching(true)
    setError('')
    try {
      const [companyData, statsData] = await Promise.all([
        fetchCompanies({ keyword: kw || undefined, industry: industry || undefined, page, page_size: pageSize }),
        fetchStatistics(),
      ])
      setCompanies(companyData.companies)
      setTotal(companyData.total)
      setStats(statsData)
    } catch {
      // Use mock data on error
      const filtered = MOCK_COMPANIES.filter(c => {
        const matchKeyword = !kw || c.name.includes(kw)
        const matchIndustry = !industry || c.industry === industry
        return matchKeyword && matchIndustry
      })
      setCompanies(filtered)
      setTotal(filtered.length)
    } finally {
      setLoading(false)
      setSearching(false)
    }
  }, [keyword, industry, page])

  useEffect(() => { loadData() }, [loadData])

  // Debounced search on keyword change
  const handleKeywordChange = (val: string) => {
    setKeyword(val)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      setPage(1)
      loadData(val)
    }, 300)
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const industries = [...new Set(MOCK_COMPANIES.map(c => c.industry))]

  const handleSearch = () => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    setPage(1)
    loadData()
  }

  if (error) return <ErrorState message={error} onRetry={loadData} />

  return (
    <div>
      <h1 className="page-title">目标公司选择</h1>
      <p className="page-desc">按名称搜索或行业筛选，选定后进入公司详情开始估值分析</p>

      {/* Search Bar */}
      <div className="search-bar" role="search" aria-label="公司搜索">
        <input
          type="text"
          placeholder="🔍 搜索公司名称..."
          value={keyword}
          onChange={e => handleKeywordChange(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && handleSearch()}
          aria-label="搜索公司名称"
        />
        <select
          value={industry}
          onChange={e => { setIndustry(e.target.value); setPage(1) }}
          aria-label="筛选行业"
        >
          <option value="">全部行业</option>
          {industries.map(ind => <option key={ind} value={ind}>{ind}</option>)}
        </select>
        <button className="btn btn-primary" onClick={handleSearch} disabled={searching} aria-label="搜索">
          {searching ? <><span className="btn-spinner" />搜索中</> : '搜索'}
        </button>
      </div>

      {/* Stats Row */}
      <div className="grid-4" style={{ marginBottom: 20 }}>
        <StatCard label="公司总数" value={stats.total_companies} sub="持续更新中" />
        <StatCard label="已有估值" value={stats.valued_companies} sub={`占比 ${stats.valued_ratio}%`} />
        <StatCard label="覆盖行业" value={stats.total_industries} sub={`${stats.industry_groups} 大类`} />
        <StatCard label="本周新增" value={stats.weekly_new_companies} sub={`↑ ${stats.weekly_new_delta} 家`} warn />
      </div>

      {loading ? <Loading /> : (
        <>
          {/* Table + Industry Chart */}
          <div className="grid-2">
            <div className="card">
              <div className="card-title"><span className="dot" />搜索结果（共 {total} 家匹配）</div>
              {companies.length === 0 ? (
                <EmptyState message="未找到匹配的公司，请调整搜索条件" />
              ) : (
                <div className="table-responsive">
                  <table aria-label="公司列表">
                    <thead>
                      <tr><th scope="col">公司名称</th><th scope="col">行业</th><th scope="col">估值状态</th><th scope="col">操作</th></tr>
                    </thead>
                    <tbody>
                      {companies.map(c => (
                        <tr key={c.company_id}>
                          <td><strong>{c.name}</strong></td>
                          <td><span className="badge badge-blue">{c.industry}</span></td>
                          <td>
                            <span className={`badge ${c.has_valuation ? 'badge-green' : 'badge-yellow'}`}>
                              {c.has_valuation ? '已估值' : '未估值'}
                            </span>
                          </td>
                          <td>
                            <button
                              className={`btn btn-sm ${c.has_valuation ? 'btn-outline' : 'btn-primary'}`}
                              onClick={() => navigate(`/companies/${c.company_id}`)}
                              aria-label={`${c.has_valuation ? '查看' : '选定'} ${c.name}`}
                            >
                              {c.has_valuation ? '查看' : '选定 →'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Pagination */}
              {totalPages > 1 && (
                <nav className="pagination" aria-label="分页导航">
                  <button disabled={page <= 1} onClick={() => setPage(p => p - 1)} aria-label="上一页">上一页</button>
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map(p => (
                    <button key={p} className={p === page ? 'active' : ''} onClick={() => setPage(p)} aria-label={`第 ${p} 页`} aria-current={p === page ? 'page' : undefined}>{p}</button>
                  ))}
                  <button disabled={page >= totalPages} onClick={() => setPage(p => p + 1)} aria-label="下一页">下一页</button>
                  <span>共 {total} 条</span>
                </nav>
              )}
            </div>

            {/* Industry Distribution */}
            <div className="card">
              <div className="card-title"><span className="dot" />行业分布（公司数量）</div>
              <div role="img" aria-label="行业分布饼图，展示各行业公司数量">
                <PieChart
                  labels={stats.industry_distribution.map(d => d.industry)}
                  data={stats.industry_distribution.map(d => d.count)}
                  doughnut
                  height={320}
                />
              </div>
            </div>
          </div>

          {/* Second Row Charts */}
          <div className="grid-2">
            <div className="card">
              <div className="card-title"><span className="dot" />估值状态分布</div>
              <div role="img" aria-label="估值状态分布饼图，已估值和未估值公司占比">
                <PieChart
                  labels={['已估值', '未估值']}
                  data={[stats.valuation_status.valued, stats.valuation_status.not_valued]}
                  colors={['#4F6BF6', '#E2E8F0']}
                  height={260}
                />
              </div>
            </div>
            <div className="card">
              <div className="card-title"><span className="dot" />各行业平均 PE 对比</div>
              <div role="img" aria-label="各行业平均PE对比柱状图">
                <BarChart
                  labels={stats.industry_avg_pe.map(d => d.industry)}
                  datasets={[{ label: '平均 PE', data: stats.industry_avg_pe.map(d => d.avg_pe) }]}
                  height={260}
                />
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
