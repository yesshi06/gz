"""估值引擎服务层 — PE可比法 / DCF / P/B + 聚合"""
import json
import os
import statistics

DATA_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data")

# 内存存储
valuation_results = {}  # {company_id: {methods, dcf_projection, ...}}


def _load_json(filename):
    filepath = os.path.join(DATA_DIR, filename)
    with open(filepath, "r", encoding="utf-8") as f:
        return json.load(f)


def _get_company_and_financials(company_id):
    companies = _load_json("companies.json")
    company = next((c for c in companies if c["company_id"] == company_id), None)
    if not company:
        return None, None, "COMPANY_NOT_FOUND"
    financials = _load_json("financials.json")
    fin = financials.get(company_id)
    if not fin or len(fin) == 0:
        return company, None, "FINANCIALS_NOT_FOUND"
    return company, fin[0], None


def _get_comparable_data(comparable_ids):
    """根据 ID 列表获取可比公司数据"""
    comparables = _load_json("comparable_companies.json")
    id_map = {c["comparable_id"]: c for c in comparables}
    return [id_map[cid] for cid in comparable_ids if cid in id_map]


# =========== PE 可比法 ===========

def _pe_valuation(comps, net_profit):
    pe_values = [c["pe"] for c in comps if c.get("pe")]
    if not pe_values:
        return None

    pe_median = round(statistics.median(pe_values), 2)
    pe_min = round(min(pe_values), 2)
    pe_max = round(max(pe_values), 2)

    valuation_mid = round(pe_median * net_profit, 2)
    valuation_low = round(pe_min * net_profit, 2)
    valuation_high = round(pe_max * net_profit, 2)

    comp_names = [c["name"] for c in comps]

    return {
        "method_name": "pe_comparable",
        "display_name": "PE 可比法",
        "valuation_low": valuation_low,
        "valuation_mid": valuation_mid,
        "valuation_high": valuation_high,
        "params": {
            "comparable_pe_median": pe_median,
            "comparable_pe_range": [pe_min, pe_max],
            "comparable_companies": comp_names,
        },
        "calculation_detail": (
            f"取{len(comps)}家可比公司PE中位数{pe_median}，"
            f"乘以目标公司净利润{net_profit:,.0f}万元，"
            f"得估值{valuation_mid:,.0f}万元"
        ),
    }


# =========== DCF 现金流折现法 ===========

def _dcf_valuation(base_cashflow, discount_rate=0.10, growth_rate=0.05, projection_years=5):
    yearly_cashflows = []
    discounted_sum = 0
    current_year = 2026

    for n in range(1, projection_years + 1):
        projected = round(base_cashflow * (1 + growth_rate) ** n, 2)
        discounted = round(projected / (1 + discount_rate) ** n, 2)
        discounted_sum += discounted
        yearly_cashflows.append({
            "year": f"{current_year + n - 1}E",
            "projected": projected,
            "discounted": discounted,
        })

    # 终值
    last_projected = base_cashflow * (1 + growth_rate) ** projection_years
    terminal_value = round(last_projected * (1 + growth_rate) / (discount_rate - growth_rate), 2)
    terminal_value_discounted = round(terminal_value / (1 + discount_rate) ** projection_years, 2)

    valuation_mid = round(discounted_sum + terminal_value_discounted, 2)
    valuation_low = round(valuation_mid * 0.8, 2)
    valuation_high = round(valuation_mid * 1.2, 2)

    method = {
        "method_name": "dcf",
        "display_name": "DCF 现金流折现法",
        "valuation_low": valuation_low,
        "valuation_mid": valuation_mid,
        "valuation_high": valuation_high,
        "params": {
            "discount_rate": discount_rate,
            "growth_rate": growth_rate,
            "projection_years": projection_years,
            "base_cashflow": base_cashflow,
        },
        "calculation_detail": (
            f"基于经营现金流{base_cashflow:,.0f}万元，"
            f"{projection_years}年预测期，折现率{discount_rate*100:.0f}%，"
            f"永续增长率{growth_rate*100:.0f}%"
        ),
    }

    dcf_projection = {
        "base_cashflow": base_cashflow,
        "discount_rate": discount_rate,
        "growth_rate": growth_rate,
        "projection_years": projection_years,
        "yearly_cashflows": yearly_cashflows,
        "terminal_value": terminal_value,
        "terminal_value_discounted": terminal_value_discounted,
    }

    return method, dcf_projection


# =========== P/B 市净率法 ===========

def _pb_valuation(comps, net_assets):
    pb_values = [c["pb"] for c in comps if c.get("pb")]
    if not pb_values:
        return None

    pb_median = round(statistics.median(pb_values), 2)
    pb_min = round(min(pb_values), 2)
    pb_max = round(max(pb_values), 2)

    valuation_mid = round(pb_median * net_assets, 2)
    valuation_low = round(pb_min * net_assets, 2)
    valuation_high = round(pb_max * net_assets, 2)

    return {
        "method_name": "pb",
        "display_name": "P/B 市净率法",
        "valuation_low": valuation_low,
        "valuation_mid": valuation_mid,
        "valuation_high": valuation_high,
        "params": {
            "comparable_pb_median": pb_median,
            "comparable_pb_range": [pb_min, pb_max],
        },
        "calculation_detail": (
            f"取可比公司PB中位数{pb_median}，"
            f"乘以目标公司净资产{net_assets:,.0f}万元，"
            f"得估值{valuation_mid:,.0f}万元"
        ),
    }


# =========== 估值聚合 (BE-10) ===========

def _format_wan_yi(value):
    """将万元转为万亿显示"""
    wan_yi = value / 100000000  # 万元 -> 万亿
    return round(wan_yi, 2)


def _compute_valuation_center(methods):
    """估值中枢：加权平均"""
    weights = {"pe_comparable": 0.40, "dcf": 0.35, "pb": 0.25}
    total_weight = 0
    weighted_sum = 0
    for m in methods:
        w = weights.get(m["method_name"], 0)
        weighted_sum += m["valuation_mid"] * w
        total_weight += w
    if total_weight == 0:
        return 0
    return round(weighted_sum / total_weight, 2)


def _compute_ai_recommendation(company, methods, comps_count):
    """AI推荐摘要"""
    industry = company.get("industry", "")

    # 根据行业选择推荐方法（使用 method_name 代码）
    method_map = {
        "互联网": "pe_comparable",
        "游戏": "pe_comparable",
        "金融科技": "pe_comparable",
        "智能硬件": "pb",
        "航天": "dcf",
        "电商": "pe_comparable",
    }
    recommended = method_map.get(industry, "pe_comparable")

    reason_map = {
        "pe_comparable": f"目标公司处于成熟期{industry}行业，盈利稳定，PE可比法最能反映市场对该行业的估值共识",
        "dcf": f"{industry}行业高增长特征明显，DCF法能更好地捕捉未来现金流价值",
        "pb": f"{industry}行业重资产属性较强，P/B法能更好地反映资产价值",
    }
    reason = reason_map.get(recommended, "综合考虑行业特征和数据质量")

    # 估值中枢文案
    center = _compute_valuation_center(methods)
    center_display = _format_wan_yi(center)

    display_name_map = {
        "pe_comparable": "PE可比法",
        "dcf": "DCF现金流折现法",
        "pb": "P/B市净率法",
    }
    recommended_display = display_name_map.get(recommended, recommended)

    summary_lines = (
        f"综合三种估值方法，{company['name']}估值中枢约{center_display}万亿元。"
        f"考虑到公司盈利能力稳定且可比公司样本充足，{recommended_display}最具参考价值。"
        f"DCF法受折现率假设影响较大，建议结合敏感性分析综合判断。"
    )

    # 置信度
    confidence = min(95, max(60, 65 + comps_count * 5))

    return {
        "recommended_method": recommended,
        "reason": reason,
        "summary": summary_lines,
        "confidence": confidence,
    }


def _compute_sensitivity(base_cashflow, projection_years):
    """敏感性分析"""
    discount_rates = [8, 9, 10, 11, 12, 13, 14]
    growth_scenarios = [3, 5, 7]

    scenarios = []
    for gr in growth_scenarios:
        valuations = []
        g = gr / 100
        for dr in discount_rates:
            d = dr / 100
            if d <= g:
                valuations.append(0)
                continue
            dcf_sum = 0
            for n in range(1, projection_years + 1):
                projected = base_cashflow * (1 + g) ** n
                discounted = projected / (1 + d) ** n
                dcf_sum += discounted
            last = base_cashflow * (1 + g) ** projection_years
            tv = last * (1 + g) / (d - g)
            tv_d = tv / (1 + d) ** projection_years
            total = dcf_sum + tv_d
            # 转为万亿
            valuations.append(round(total / 100000000, 2))
        scenarios.append({
            "growth_rate": gr,
            "valuations": valuations,
        })

    return {
        "discount_rates": discount_rates,
        "scenarios": scenarios,
    }


def _compute_confidence_scores(company, comps_count):
    """可信度评分"""
    industry = company.get("industry", "")

    # PE 可比法
    pe_data_quality = min(95, 70 + comps_count * 5)
    pe_applicability = 85 if industry in ["互联网", "游戏", "电商", "金融科技"] else 60
    pe_sample = min(95, 60 + comps_count * 7)

    # DCF
    dcf_data_quality = 75
    dcf_applicability = 85 if industry in ["航天", "智能硬件"] else 75
    dcf_sample = 70

    # PB
    pb_data_quality = min(90, 65 + comps_count * 5)
    pb_applicability = 80 if industry in ["智能硬件", "金融科技"] else 55
    pb_sample = min(90, 55 + comps_count * 7)

    return [
        {
            "method_name": "pe_comparable",
            "display_name": "PE 可比法",
            "data_quality": pe_data_quality,
            "method_applicability": pe_applicability,
            "sample_sufficiency": pe_sample,
        },
        {
            "method_name": "dcf",
            "display_name": "DCF 法",
            "data_quality": dcf_data_quality,
            "method_applicability": dcf_applicability,
            "sample_sufficiency": dcf_sample,
        },
        {
            "method_name": "pb",
            "display_name": "P/B 法",
            "data_quality": pb_data_quality,
            "method_applicability": pb_applicability,
            "sample_sufficiency": pb_sample,
        },
    ]


# =========== 公开 API ===========

def run_valuation(company_id, comparable_ids, dcf_discount_rate=0.10,
                  dcf_growth_rate=0.05, dcf_projection_years=5):
    """运行三种估值引擎（BE-9）"""
    company, latest, err = _get_company_and_financials(company_id)
    if err:
        return None, err

    comps = _get_comparable_data(comparable_ids)
    if not comps:
        return None, "NO_COMPARABLES"

    net_profit = latest["net_profit"]
    net_assets = latest["net_assets"]
    base_cashflow = latest["operating_cashflow"]

    methods = []

    # PE 可比法
    pe_result = _pe_valuation(comps, net_profit)
    if pe_result:
        methods.append(pe_result)

    # DCF
    dcf_result, dcf_projection = _dcf_valuation(
        base_cashflow, dcf_discount_rate, dcf_growth_rate, dcf_projection_years
    )
    methods.append(dcf_result)

    # P/B
    pb_result = _pb_valuation(comps, net_assets)
    if pb_result:
        methods.append(pb_result)

    # 散点图数据
    comparable_scatter = [
        {"name": c["name"], "pe": c["pe"], "pb": c["pb"], "revenue": c["revenue"]}
        for c in comps
    ]

    # 存储结果
    valuation_results[company_id] = {
        "company": company,
        "latest": latest,
        "methods": methods,
        "dcf_projection": dcf_projection,
        "comparable_scatter": comparable_scatter,
        "comparable_count": len(comps),
    }

    return {
        "company_id": company_id,
        "methods_computed": len(methods),
        "methods": [m["method_name"] for m in methods],
        "message": "估值计算完成，请查看详情",
    }, None


def get_valuation_methods(company_id):
    """获取各方法估值详情（BE-10 methods）"""
    companies = _load_json("companies.json")
    company = next((c for c in companies if c["company_id"] == company_id), None)
    if not company:
        return None, "COMPANY_NOT_FOUND"

    result = valuation_results.get(company_id)
    if not result:
        return None, "VALUATION_NOT_FOUND"

    latest = result["latest"]

    return {
        "company_id": company_id,
        "company_name": result["company"]["name"],
        "target_net_profit": latest["net_profit"],
        "target_net_assets": latest["net_assets"],
        "comparable_count": result["comparable_count"],
        "methods": result["methods"],
        "dcf_projection": result["dcf_projection"],
        "comparable_scatter": result["comparable_scatter"],
    }, None


def get_valuation_summary(company_id):
    """获取估值综合摘要（BE-10 summary）"""
    companies = _load_json("companies.json")
    company = next((c for c in companies if c["company_id"] == company_id), None)
    if not company:
        return None, "COMPANY_NOT_FOUND"

    result = valuation_results.get(company_id)
    if not result:
        return None, "VALUATION_NOT_FOUND"

    methods = result["methods"]
    latest = result["latest"]
    comps_count = result["comparable_count"]

    # 估值中枢
    valuation_center = _compute_valuation_center(methods)

    # 综合区间
    all_lows = [m["valuation_low"] for m in methods]
    all_highs = [m["valuation_high"] for m in methods]
    valuation_range_low = min(all_lows) if all_lows else 0
    valuation_range_high = max(all_highs) if all_highs else 0

    # 方法摘要
    weight_map = {"pe_comparable": 40, "dcf": 35, "pb": 25}
    display_name_map = {"pe_comparable": "PE 可比法", "dcf": "DCF 法", "pb": "P/B 法"}

    methods_summary = []
    for m in methods:
        low_display = _format_wan_yi(m["valuation_low"])
        high_display = _format_wan_yi(m["valuation_high"])
        methods_summary.append({
            "method_name": m["method_name"],
            "display_name": display_name_map.get(m["method_name"], m["display_name"]),
            "valuation_low": m["valuation_low"],
            "valuation_mid": m["valuation_mid"],
            "valuation_high": m["valuation_high"],
            "valuation_range": f"{low_display}万亿 ~ {high_display}万亿",
            "weight": weight_map.get(m["method_name"], 0),
        })

    # AI推荐
    ai_recommendation = _compute_ai_recommendation(result["company"], methods, comps_count)

    # 敏感性分析
    base_cashflow = latest["operating_cashflow"]
    dcf_proj = result.get("dcf_projection", {})
    proj_years = dcf_proj.get("projection_years", 5)
    sensitivity = _compute_sensitivity(base_cashflow, proj_years)

    # 可信度
    confidence_scores = _compute_confidence_scores(result["company"], comps_count)

    return {
        "company_id": company_id,
        "company_name": result["company"]["name"],
        "valuation_center": valuation_center,
        "valuation_range_low": valuation_range_low,
        "valuation_range_high": valuation_range_high,
        "methods_summary": methods_summary,
        "ai_recommendation": ai_recommendation,
        "sensitivity_analysis": sensitivity,
        "confidence_scores": confidence_scores,
    }, None
