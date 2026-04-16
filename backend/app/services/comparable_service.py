"""可比公司推荐与管理服务层"""
import json
import os

DATA_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data")

# 内存存储：已确认的可比公司
confirmed_comparables = {}  # {company_id: [comparable_ids]}

# 行业相关性映射
RELATED_INDUSTRIES = {
    "互联网": ["游戏", "电商"],
    "游戏": ["互联网", "电商"],
    "金融科技": ["互联网"],
    "智能硬件": ["互联网"],
    "航天": ["智能硬件"],
    "电商": ["互联网", "金融科技"],
}

# 业务模式相关性映射
RELATED_MODELS = {
    "平台型": ["综合型"],
    "产品型": ["制造型"],
    "自营型": ["产品型", "制造型"],
    "综合型": ["平台型", "自营型"],
    "制造型": ["产品型"],
    "服务型": ["平台型"],
}


def _load_json(filename):
    """加载 JSON 数据文件"""
    filepath = os.path.join(DATA_DIR, filename)
    with open(filepath, "r", encoding="utf-8") as f:
        return json.load(f)


def _load_comparable_companies():
    """加载可比公司数据库"""
    return _load_json("comparable_companies.json")


def _load_companies():
    """加载目标公司数据"""
    return _load_json("companies.json")


def _load_financials():
    """加载财务数据"""
    return _load_json("financials.json")


def _get_target_company(company_id):
    """获取目标公司信息及最新财务数据"""
    companies = _load_companies()
    company = next((c for c in companies if c["company_id"] == company_id), None)
    if not company:
        return None, None

    financials = _load_financials()
    fin = financials.get(company_id)
    latest = fin[0] if fin and len(fin) > 0 else None

    return company, latest


# =========== 5维相似度计算 ===========

def _industry_similarity(target_industry, comp_industry):
    """行业相似度"""
    if target_industry == comp_industry:
        return 95
    related = RELATED_INDUSTRIES.get(target_industry, [])
    if comp_industry in related:
        return 60
    return 30


def _scale_similarity(target_revenue, comp_revenue):
    """规模匹配度：基于 revenue 对数比较"""
    if target_revenue <= 0 or comp_revenue <= 0:
        return 50
    import math
    ratio = comp_revenue / target_revenue
    log_ratio = abs(math.log10(ratio))
    # log_ratio=0 -> 100, log_ratio>=2 -> 0
    score = max(0, 100 - log_ratio * 50)
    return round(min(100, score), 1)


def _business_model_similarity(target_model, comp_model):
    """业务模式相似度"""
    if target_model == comp_model:
        return 90
    related = RELATED_MODELS.get(target_model, [])
    if comp_model in related:
        return 60
    return 30


def _profitability_similarity(target_margin, comp_margin):
    """盈利能力相似度：基于净利润率比较"""
    diff = abs(target_margin - comp_margin)
    # 差距0% -> 100, 差距>=30% -> 10
    score = max(10, 100 - diff * 3)
    return round(min(100, score), 1)


def _growth_similarity(target_growth, comp_growth):
    """增长趋势相似度：基于营收增速比较"""
    diff = abs(target_growth - comp_growth)
    score = max(10, 100 - diff * 2.5)
    return round(min(100, score), 1)


def _compute_similarity(target_company, target_latest, comp):
    """计算综合5维相似度"""
    # 目标公司指标
    target_revenue = target_latest.get("revenue", 0) if target_latest else 0
    target_net_profit = target_latest.get("net_profit", 0) if target_latest else 0
    target_margin = (target_net_profit / target_revenue * 100) if target_revenue else 0

    # 可比公司指标
    comp_revenue = comp.get("revenue", 0)
    comp_net_profit = comp.get("net_profit", 0)
    comp_margin = (comp_net_profit / comp_revenue * 100) if comp_revenue else 0

    # 推断目标公司业务模式（基于行业）
    industry_model_map = {
        "互联网": "平台型",
        "游戏": "产品型",
        "金融科技": "平台型",
        "智能硬件": "产品型",
        "航天": "制造型",
        "电商": "平台型",
    }
    target_model = industry_model_map.get(target_company.get("industry", ""), "综合型")

    # 推断增长率 — 简单用行业默认
    industry_growth_map = {
        "互联网": 18, "游戏": 17, "金融科技": 10,
        "智能硬件": 15, "航天": 22, "电商": 20,
    }
    target_growth = industry_growth_map.get(target_company.get("industry", ""), 12)

    growth_level_map = {"高": 20, "中": 12, "低": 5}
    comp_growth = growth_level_map.get(comp.get("growth_level", "中"), 12)

    dims = {
        "industry": _industry_similarity(target_company.get("industry", ""), comp.get("industry", "")),
        "scale": _scale_similarity(target_revenue, comp_revenue),
        "business_model": _business_model_similarity(target_model, comp.get("business_model", "")),
        "profitability": _profitability_similarity(target_margin, comp_margin),
        "growth": _growth_similarity(target_growth, comp_growth),
    }

    # 加权平均 / 100
    weights = {"industry": 0.30, "scale": 0.25, "business_model": 0.15, "profitability": 0.15, "growth": 0.15}
    total = sum(dims[k] * weights[k] for k in dims)
    similarity_score = round(total / 100, 2)

    return similarity_score, dims


def _generate_reason(target_company, comp, dims):
    """生成推荐理由文案"""
    reasons = []
    if dims["industry"] >= 90:
        reasons.append(f"同为{comp['industry']}行业")
    elif dims["industry"] >= 50:
        reasons.append(f"所处{comp['industry']}行业与目标行业相关")

    if dims["scale"] >= 70:
        reasons.append("营收规模相近")
    if dims["business_model"] >= 80:
        reasons.append(f"同为{comp.get('business_model', '')}企业")
    if dims["profitability"] >= 75:
        reasons.append("盈利能力相当")
    if dims["growth"] >= 75:
        reasons.append("增长态势相似")

    if not reasons:
        reasons.append(f"{comp['industry']}行业代表性企业")

    return "，".join(reasons)


# =========== 公开API ===========

def recommend_comparables(company_id):
    """AI推荐可比公司（BE-6）"""
    target_company, target_latest = _get_target_company(company_id)
    if not target_company:
        return None, "COMPANY_NOT_FOUND"

    comparables = _load_comparable_companies()

    try:
        scored = []
        for comp in comparables:
            score, dims = _compute_similarity(target_company, target_latest, comp)
            scored.append({
                "comparable_id": comp["comparable_id"],
                "name": comp["name"],
                "industry": comp["industry"],
                "similarity_score": score,
                "similarity_dimensions": dims,
                "comp_data": comp,
            })

        # 按综合相似度降序
        scored.sort(key=lambda x: x["similarity_score"], reverse=True)

        # 取 top 5
        top = scored[:5]

        recommendations = []
        for item in top:
            reason = _generate_reason(target_company, item["comp_data"], item["similarity_dimensions"])
            recommendations.append({
                "comparable_id": item["comparable_id"],
                "name": item["name"],
                "industry": item["industry"],
                "reason": reason,
                "similarity_score": item["similarity_score"],
                "similarity_dimensions": item["similarity_dimensions"],
            })

        prompt_summary = (
            f"基于{target_company['name']}的行业属性（{target_company['industry']}）、"
            f"营收规模和业务模式，推荐以下 {len(recommendations)} 家可比上市公司。"
        )

        return {
            "company_id": company_id,
            "prompt_summary": prompt_summary,
            "recommendations": recommendations,
        }, None

    except Exception:
        # 降级方案：返回同行业公司按 revenue 排序
        fallback = [c for c in comparables if c["industry"] == target_company.get("industry", "")]
        fallback.sort(key=lambda x: x.get("revenue", 0), reverse=True)
        fallback = fallback[:4]

        recommendations = []
        for comp in fallback:
            recommendations.append({
                "comparable_id": comp["comparable_id"],
                "name": comp["name"],
                "industry": comp["industry"],
                "reason": f"同行业（{comp['industry']}）代表性企业",
                "similarity_score": 0.70,
                "similarity_dimensions": {
                    "industry": 95, "scale": 50, "business_model": 50,
                    "profitability": 50, "growth": 50,
                },
            })

        return {
            "company_id": company_id,
            "prompt_summary": f"AI推荐引擎暂时不可用，已按同行业规模排序推荐 {len(recommendations)} 家可比公司。",
            "recommendations": recommendations,
        }, None


def get_candidates(company_id, keyword=None, industry=None, limit=20):
    """获取可比公司候选列表（BE-6 candidates）"""
    target_company, _ = _get_target_company(company_id)
    if not target_company:
        return None, "COMPANY_NOT_FOUND"

    comparables = _load_comparable_companies()

    # 筛选
    if keyword:
        comparables = [c for c in comparables if keyword.lower() in c["name"].lower()]
    if industry:
        comparables = [c for c in comparables if c["industry"] == industry]

    # 截取
    comparables = comparables[:limit]

    candidates = []
    for c in comparables:
        candidates.append({
            "comparable_id": c["comparable_id"],
            "name": c["name"],
            "industry": c["industry"],
            "stock_price": c["stock_price"],
            "pe": c["pe"],
            "pb": c["pb"],
            "market_hint": c.get("market_hint", ""),
        })

    return {
        "company_id": company_id,
        "candidates": candidates,
    }, None


def confirm_comparables(company_id, comparable_ids):
    """确认可比公司列表（PUT）"""
    target_company, _ = _get_target_company(company_id)
    if not target_company:
        return None, "COMPANY_NOT_FOUND"

    # 验证 comparable_ids 存在
    comparables = _load_comparable_companies()
    valid_ids = {c["comparable_id"] for c in comparables}
    filtered = [cid for cid in comparable_ids if cid in valid_ids]

    confirmed_comparables[company_id] = filtered

    return {
        "company_id": company_id,
        "confirmed_count": len(filtered),
        "comparable_ids": filtered,
    }, None


def get_confirmed_comparables(company_id):
    """获取已确认的可比公司及完整指标（GET）"""
    target_company, _ = _get_target_company(company_id)
    if not target_company:
        return None, "COMPANY_NOT_FOUND"

    ids = confirmed_comparables.get(company_id, [])
    if not ids:
        return {
            "company_id": company_id,
            "comparables": [],
        }, None

    comparables = _load_comparable_companies()
    id_map = {c["comparable_id"]: c for c in comparables}

    result = []
    for cid in ids:
        c = id_map.get(cid)
        if c:
            result.append({
                "comparable_id": c["comparable_id"],
                "name": c["name"],
                "industry": c["industry"],
                "stock_price": c["stock_price"],
                "pe": c["pe"],
                "pb": c["pb"],
                "net_profit": c["net_profit"],
                "net_assets": c["net_assets"],
                "revenue": c["revenue"],
            })

    return {
        "company_id": company_id,
        "comparables": result,
    }, None


def validate_comparable_ids(comparable_ids):
    """验证 comparable_ids 是否都存在，返回无效 ID 列表"""
    comparables = _load_comparable_companies()
    valid_ids = {c["comparable_id"] for c in comparables}
    invalid = [cid for cid in comparable_ids if cid not in valid_ids]
    return invalid


def get_confirmed_ids(company_id):
    """获取已确认的可比公司 ID 列表（内部使用）"""
    return confirmed_comparables.get(company_id, [])
