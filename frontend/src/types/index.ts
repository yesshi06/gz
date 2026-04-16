// ===== API 统一响应 =====
export interface ApiResponse<T> {
  traceId: string;
  data: T;
}

export interface ApiError {
  error: {
    code: string;
    message: string;
    details: Record<string, unknown>;
    traceId: string;
  };
}

// ===== 公司基础信息 =====
export interface Company {
  company_id: string;
  name: string;
  industry: string;
  has_valuation: boolean;
}

export interface CompanyListData {
  total: number;
  page: number;
  page_size: number;
  companies: Company[];
}

// ===== 公司详情 =====
export interface PEDistribution {
  range: string;
  count: number;
}

export interface IndustryInfo {
  avg_pe: number;
  growth_rate: number;
  company_count: number;
  pe_distribution: PEDistribution[];
}

export interface CompanyDetail {
  company_id: string;
  name: string;
  industry: string;
  founded_year?: number;
  description?: string;
  has_financials: boolean;
  industry_info: IndustryInfo;
}

// ===== 财务数据 =====
export interface FinancialPeriod {
  period: string;
  revenue: number;
  net_profit: number;
  total_assets: number;
  net_assets: number;
  operating_cashflow: number;
  eps?: number | null;
  stock_price?: number | null;
}

export interface LatestSummary {
  period: string;
  revenue: number;
  net_profit: number;
  total_assets: number;
  net_assets: number;
  operating_cashflow: number;
  yoy_revenue: number;
  yoy_net_profit: number;
  yoy_net_assets: number;
  summary_note?: string;
}

export interface FinancialRatios {
  net_profit_margin: number;
  roa: number;
  revenue_growth: number;
  cashflow_ratio: number;
  debt_ratio: number;
}

export interface FinancialsResponse {
  company_id: string;
  latest_summary: LatestSummary;
  financials: FinancialPeriod[];
  ratios: FinancialRatios;
  industry_avg_ratios: FinancialRatios;
}

// ===== 统计数据 =====
export interface IndustryDistribution {
  industry: string;
  count: number;
}

export interface IndustryAvgPE {
  industry: string;
  avg_pe: number;
}

export interface StatisticsResponse {
  total_companies: number;
  valued_companies: number;
  valued_ratio: number;
  total_industries: number;
  industry_groups: number;
  weekly_new_companies: number;
  weekly_new_delta: number;
  industry_distribution: IndustryDistribution[];
  valuation_status: {
    valued: number;
    not_valued: number;
  };
  industry_avg_pe: IndustryAvgPE[];
}

// ===== 可比公司 =====
export interface SimilarityDimensions {
  industry: number;
  scale: number;
  business_model: number;
  profitability: number;
  growth: number;
}

export interface Recommendation {
  comparable_id: string;
  name: string;
  industry: string;
  reason: string;
  similarity_score: number;
  similarity_dimensions: SimilarityDimensions;
}

export interface RecommendResponse {
  company_id: string;
  prompt_summary: string;
  recommendations: Recommendation[];
}

export interface ComparableCompany {
  comparable_id: string;
  name: string;
  industry: string;
  stock_price: number;
  pe: number;
  pb: number;
  net_profit: number;
  net_assets: number;
  revenue: number;
}

export interface ComparablesResponse {
  company_id: string;
  comparables: ComparableCompany[];
}

// ===== 估值 =====
export interface ValuationMethod {
  method_name: string;
  display_name: string;
  valuation_low: number;
  valuation_mid: number;
  valuation_high: number;
  params: Record<string, unknown>;
  calculation_detail: string;
}

export interface DCFProjection {
  base_cashflow: number;
  discount_rate: number;
  growth_rate: number;
  projection_years: number;
  yearly_cashflows: {
    year: string;
    projected: number;
    discounted: number;
  }[];
  terminal_value: number;
  terminal_value_discounted: number;
}

export interface ValuationMethodsResponse {
  company_id: string;
  company_name: string;
  target_net_profit: number;
  target_net_assets: number;
  comparable_count: number;
  methods: ValuationMethod[];
  dcf_projection?: DCFProjection;
  comparable_scatter?: {
    name: string;
    pe: number;
    pb: number;
    revenue: number;
  }[];
}

export interface MethodSummary {
  method_name: string;
  display_name: string;
  valuation_low: number;
  valuation_mid: number;
  valuation_high: number;
  valuation_range: string;
  weight: number;
}

export interface ValuationSummaryResponse {
  company_id: string;
  company_name: string;
  valuation_center: number;
  valuation_range_low: number;
  valuation_range_high: number;
  methods_summary: MethodSummary[];
  ai_recommendation: {
    recommended_method: string;
    reason: string;
    summary: string;
    confidence: number;
  };
  sensitivity_analysis: {
    discount_rates: number[];
    scenarios: {
      growth_rate: number;
      valuations: number[];
    }[];
  };
  confidence_scores: {
    method_name: string;
    display_name: string;
    data_quality: number;
    method_applicability: number;
    sample_sufficiency: number;
  }[];
}
