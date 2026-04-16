"""公司数据服务层"""
import json
import os

DATA_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data")


def _load_json(filename):
    """加载 JSON 数据文件"""
    filepath = os.path.join(DATA_DIR, filename)
    with open(filepath, "r", encoding="utf-8") as f:
        return json.load(f)


def get_companies(keyword=None, industry=None, page=1, page_size=20):
    """获取公司列表，支持搜索、筛选、分页"""
    companies = _load_json("companies.json")

    # 关键字搜索
    if keyword:
        companies = [c for c in companies if keyword.lower() in c["name"].lower()]

    # 行业筛选
    if industry:
        companies = [c for c in companies if c["industry"] == industry]

    total = len(companies)

    # 分页
    start = (page - 1) * page_size
    end = start + page_size
    paged = companies[start:end]

    # 只返回列表需要的字段
    result = []
    for c in paged:
        result.append({
            "company_id": c["company_id"],
            "name": c["name"],
            "industry": c["industry"],
            "has_valuation": c.get("has_valuation", False),
        })

    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        "companies": result,
    }


def get_statistics():
    """获取统计与图表数据"""
    companies = _load_json("companies.json")
    industry_stats = _load_json("industry_stats.json")

    total_companies = len(companies)
    valued_companies = sum(1 for c in companies if c.get("has_valuation"))
    valued_ratio = round(valued_companies / total_companies * 100, 1) if total_companies else 0

    # 行业分布
    industry_count = {}
    for c in companies:
        ind = c["industry"]
        industry_count[ind] = industry_count.get(ind, 0) + 1

    industry_distribution = [
        {"industry": k, "count": v} for k, v in industry_count.items()
    ]

    # 各行业平均 PE
    industry_avg_pe = [
        {"industry": k, "avg_pe": v["avg_pe"]}
        for k, v in industry_stats.items()
    ]

    return {
        "total_companies": total_companies,
        "valued_companies": valued_companies,
        "valued_ratio": valued_ratio,
        "total_industries": len(industry_count),
        "industry_groups": len(industry_count),
        "weekly_new_companies": 2,
        "weekly_new_delta": 1,
        "industry_distribution": industry_distribution,
        "valuation_status": {
            "valued": valued_companies,
            "not_valued": total_companies - valued_companies,
        },
        "industry_avg_pe": industry_avg_pe,
    }


def get_company_detail(company_id):
    """获取公司详情与行业信息"""
    companies = _load_json("companies.json")
    industry_stats = _load_json("industry_stats.json")

    company = next((c for c in companies if c["company_id"] == company_id), None)
    if not company:
        return None

    industry = company["industry"]
    ind_info = industry_stats.get(industry, {})

    return {
        "company_id": company["company_id"],
        "name": company["name"],
        "industry": company["industry"],
        "founded_year": company.get("founded_year"),
        "description": company.get("description", ""),
        "has_financials": company.get("has_financials", False),
        "industry_info": {
            "avg_pe": ind_info.get("avg_pe", 0),
            "growth_rate": ind_info.get("growth_rate", 0),
            "company_count": ind_info.get("company_count", 0),
            "pe_distribution": ind_info.get("pe_distribution", []),
        },
    }


def get_company_financials(company_id):
    """获取公司财务数据"""
    companies = _load_json("companies.json")
    financials_data = _load_json("financials.json")
    industry_stats = _load_json("industry_stats.json")

    company = next((c for c in companies if c["company_id"] == company_id), None)
    if not company:
        return None, "COMPANY_NOT_FOUND"

    financials = financials_data.get(company_id)
    if not financials or len(financials) == 0:
        return None, "FINANCIALS_NOT_FOUND"

    # 最新一期数据
    latest = financials[0]
    prev = financials[1] if len(financials) > 1 else None

    # 计算同比
    yoy_revenue = round((latest["revenue"] - prev["revenue"]) / prev["revenue"] * 100, 1) if prev and prev["revenue"] else 0
    yoy_net_profit = round((latest["net_profit"] - prev["net_profit"]) / prev["net_profit"] * 100, 1) if prev and prev["net_profit"] else 0
    yoy_net_assets = round((latest["net_assets"] - prev["net_assets"]) / prev["net_assets"] * 100, 1) if prev and prev["net_assets"] else 0

    latest_summary = {
        "period": latest["period"],
        "revenue": latest["revenue"],
        "net_profit": latest["net_profit"],
        "total_assets": latest["total_assets"],
        "net_assets": latest["net_assets"],
        "operating_cashflow": latest["operating_cashflow"],
        "yoy_revenue": yoy_revenue,
        "yoy_net_profit": yoy_net_profit,
        "yoy_net_assets": yoy_net_assets,
        "summary_note": _generate_summary_note(yoy_revenue, yoy_net_profit),
    }

    # 计算财务比率
    net_profit_margin = round(latest["net_profit"] / latest["revenue"] * 100, 1) if latest["revenue"] else 0
    roa = round(latest["net_profit"] / latest["total_assets"] * 100, 1) if latest["total_assets"] else 0
    revenue_growth = yoy_revenue
    cashflow_ratio = round(latest["operating_cashflow"] / latest["revenue"] * 100, 1) if latest["revenue"] else 0
    debt_ratio = round((latest["total_assets"] - latest["net_assets"]) / latest["total_assets"] * 100, 1) if latest["total_assets"] else 0

    ratios = {
        "net_profit_margin": net_profit_margin,
        "roa": roa,
        "revenue_growth": revenue_growth,
        "cashflow_ratio": cashflow_ratio,
        "debt_ratio": debt_ratio,
    }

    # 行业平均比率
    industry = company["industry"]
    ind_info = industry_stats.get(industry, {})
    industry_avg_ratios = {
        "net_profit_margin": 15.0,
        "roa": 6.0,
        "revenue_growth": ind_info.get("growth_rate", 12.0),
        "cashflow_ratio": 20.0,
        "debt_ratio": 52.0,
    }

    return {
        "company_id": company_id,
        "latest_summary": latest_summary,
        "financials": financials,
        "ratios": ratios,
        "industry_avg_ratios": industry_avg_ratios,
    }, None


def _generate_summary_note(yoy_revenue, yoy_net_profit):
    """根据同比增速生成摘要说明"""
    if yoy_revenue > 20 and yoy_net_profit > 20:
        return "高速增长"
    elif yoy_revenue > 10 and yoy_net_profit > 10:
        return "稳健增长"
    elif yoy_revenue > 0 and yoy_net_profit > 0:
        return "温和增长"
    elif yoy_revenue < 0 or yoy_net_profit < 0:
        return "业绩承压"
    else:
        return "基本持平"
