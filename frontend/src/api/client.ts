import axios from 'axios';
import type {
  ApiResponse,
  CompanyListData,
  CompanyDetail,
  FinancialsResponse,
  StatisticsResponse,
  RecommendResponse,
  ComparablesResponse,
  ValuationMethodsResponse,
  ValuationSummaryResponse,
} from '../types';

const api = axios.create({
  baseURL: '/api/v1/valuation',
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

// 公司列表
export async function fetchCompanies(params: {
  keyword?: string;
  industry?: string;
  page?: number;
  page_size?: number;
}): Promise<CompanyListData> {
  const res = await api.get<ApiResponse<CompanyListData>>('/companies', { params });
  return res.data.data;
}

// 统计数据
export async function fetchStatistics(): Promise<StatisticsResponse> {
  const res = await api.get<ApiResponse<StatisticsResponse>>('/statistics');
  return res.data.data;
}

// 公司详情
export async function fetchCompanyDetail(id: string): Promise<CompanyDetail> {
  const res = await api.get<ApiResponse<CompanyDetail>>(`/companies/${id}`);
  return res.data.data;
}

// 财务数据
export async function fetchFinancials(id: string): Promise<FinancialsResponse> {
  const res = await api.get<ApiResponse<FinancialsResponse>>(`/companies/${id}/financials`);
  return res.data.data;
}

// AI 推荐可比公司
export async function recommendComparables(id: string): Promise<RecommendResponse> {
  const res = await api.post<ApiResponse<RecommendResponse>>(`/companies/${id}/comparables/recommend`);
  return res.data.data;
}

// 手动搜索候选可比公司
export async function searchCandidates(id: string, params: {
  keyword?: string;
  industry?: string;
  limit?: number;
}): Promise<{ company_id: string; candidates: { comparable_id: string; name: string; industry: string; stock_price?: number; pe?: number | null; pb?: number; market_hint?: string }[] }> {
  const res = await api.get<ApiResponse<{ company_id: string; candidates: { comparable_id: string; name: string; industry: string; stock_price?: number; pe?: number | null; pb?: number; market_hint?: string }[] }>>(`/companies/${id}/comparables/candidates`, { params });
  return res.data.data;
}

// 确认可比公司列表
export async function confirmComparables(id: string, comparableIds: string[]): Promise<{ company_id: string; confirmed_count: number; comparable_ids: string[] }> {
  const res = await api.put<ApiResponse<{ company_id: string; confirmed_count: number; comparable_ids: string[] }>>(`/companies/${id}/comparables`, { comparable_ids: comparableIds });
  return res.data.data;
}

// 获取已确认可比公司
export async function fetchComparables(id: string): Promise<ComparablesResponse> {
  const res = await api.get<ApiResponse<ComparablesResponse>>(`/companies/${id}/comparables`);
  return res.data.data;
}

// 运行估值计算
export async function runValuation(id: string, params?: {
  dcf_discount_rate?: number;
  dcf_growth_rate?: number;
  dcf_projection_years?: number;
}): Promise<{ company_id: string; methods_computed: number; methods: string[]; message: string }> {
  const res = await api.post<ApiResponse<{ company_id: string; methods_computed: number; methods: string[]; message: string }>>(`/companies/${id}/valuations/run`, params || {});
  return res.data.data;
}

// 获取各方法估值详情
export async function fetchValuationMethods(id: string): Promise<ValuationMethodsResponse> {
  const res = await api.get<ApiResponse<ValuationMethodsResponse>>(`/companies/${id}/valuations/methods`);
  return res.data.data;
}

// 获取估值结果综合摘要
export async function fetchValuationSummary(id: string): Promise<ValuationSummaryResponse> {
  const res = await api.get<ApiResponse<ValuationSummaryResponse>>(`/companies/${id}/valuations/summary`);
  return res.data.data;
}

export default api;
