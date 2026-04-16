"""服务层单元测试"""
import math
from app.services.comparable_service import (
    _industry_similarity, _scale_similarity, _business_model_similarity,
    _profitability_similarity, _growth_similarity, _compute_similarity,
    recommend_comparables, validate_comparable_ids,
)
from app.services.valuation_service import (
    _pe_valuation, _dcf_valuation, _pb_valuation,
    _compute_valuation_center, _compute_sensitivity,
    _compute_confidence_scores, _compute_ai_recommendation,
)


# =========== 相似度计算 ===========

def test_industry_similarity_same():
    """同行业相似度"""
    assert _industry_similarity("互联网", "互联网") == 95


def test_industry_similarity_related():
    """相关行业相似度"""
    assert _industry_similarity("互联网", "游戏") == 60


def test_industry_similarity_unrelated():
    """无关行业相似度"""
    assert _industry_similarity("互联网", "航天") == 30


def test_scale_similarity_equal():
    """相同规模"""
    score = _scale_similarity(1000000, 1000000)
    assert score >= 95


def test_scale_similarity_different():
    """不同规模"""
    score = _scale_similarity(1000000, 100)
    assert score < 50


def test_scale_similarity_zero():
    """零营收"""
    assert _scale_similarity(0, 1000000) == 50
    assert _scale_similarity(1000000, 0) == 50


def test_similarity_calculation():
    """综合相似度计算"""
    target = {"industry": "互联网"}
    target_latest = {"revenue": 6000000, "net_profit": 1200000}
    comp = {
        "industry": "互联网", "revenue": 55000000, "net_profit": 12500000,
        "business_model": "平台型", "growth_level": "中",
    }
    score, dims = _compute_similarity(target, target_latest, comp)
    assert 0 <= score <= 1
    assert all(k in dims for k in ["industry", "scale", "business_model", "profitability", "growth"])


# =========== PE 引擎 ===========

def test_pe_engine():
    """PE引擎数学验证"""
    comps = [
        {"name": "A", "pe": 20.0, "pb": 3.0},
        {"name": "B", "pe": 30.0, "pb": 4.0},
        {"name": "C", "pe": 25.0, "pb": 3.5},
    ]
    net_profit = 1000000
    result = _pe_valuation(comps, net_profit)
    assert result is not None
    assert result["method_name"] == "pe_comparable"
    # 中位数 PE = 25.0, 估值 = 25.0 * 1000000
    assert result["valuation_mid"] == 25000000.0
    assert result["valuation_low"] <= result["valuation_mid"] <= result["valuation_high"]


def test_pe_no_data():
    """无 PE 数据返回 None"""
    comps = [{"name": "A", "pe": None}]
    result = _pe_valuation(comps, 1000000)
    assert result is None


# =========== DCF 引擎 ===========

def test_dcf_engine():
    """DCF引擎数学验证"""
    base_cashflow = 1500000
    method, proj = _dcf_valuation(base_cashflow, 0.10, 0.05, 5)
    assert method["method_name"] == "dcf"
    assert method["valuation_mid"] > 0
    assert method["valuation_low"] < method["valuation_mid"] < method["valuation_high"]
    assert len(proj["yearly_cashflows"]) == 5
    assert proj["terminal_value"] > 0
    assert proj["terminal_value_discounted"] > 0


def test_dcf_projection_years():
    """DCF 预测年份数正确"""
    _, proj = _dcf_valuation(1000000, 0.10, 0.03, 7)
    assert len(proj["yearly_cashflows"]) == 7


# =========== PB 引擎 ===========

def test_pb_engine():
    """PB引擎数学验证"""
    comps = [
        {"name": "A", "pb": 3.0, "pe": 20.0},
        {"name": "B", "pb": 5.0, "pe": 25.0},
    ]
    net_assets = 8000000
    result = _pb_valuation(comps, net_assets)
    assert result is not None
    assert result["method_name"] == "pb"
    # 中位数 PB = 4.0, 估值 = 4.0 * 8000000
    assert result["valuation_mid"] == 32000000.0
    assert result["valuation_low"] <= result["valuation_mid"] <= result["valuation_high"]


# =========== 聚合与其他 ===========

def test_valuation_aggregation():
    """聚合权重"""
    methods = [
        {"method_name": "pe_comparable", "valuation_mid": 27000000},
        {"method_name": "dcf", "valuation_mid": 25000000},
        {"method_name": "pb", "valuation_mid": 32000000},
    ]
    center = _compute_valuation_center(methods)
    assert center > 0
    # 加权: 0.40*27M + 0.35*25M + 0.25*32M = 10.8M+8.75M+8M = 27.55M
    assert abs(center - 27550000) < 1


def test_sensitivity_analysis():
    """敏感性分析矩阵"""
    result = _compute_sensitivity(1500000, 5)
    assert "discount_rates" in result
    assert "scenarios" in result
    assert len(result["scenarios"]) == 3
    for sc in result["scenarios"]:
        assert "growth_rate" in sc
        assert "valuations" in sc
        assert len(sc["valuations"]) == 7


def test_confidence_scores():
    """可信度评分范围"""
    company = {"industry": "互联网"}
    scores = _compute_confidence_scores(company, 4)
    assert len(scores) == 3
    for s in scores:
        assert 0 <= s["data_quality"] <= 100
        assert 0 <= s["method_applicability"] <= 100
        assert 0 <= s["sample_sufficiency"] <= 100


def test_ai_recommendation():
    """AI推荐逻辑"""
    company = {"name": "字节跳动", "industry": "互联网"}
    methods = [
        {"method_name": "pe_comparable", "valuation_mid": 27000000},
        {"method_name": "dcf", "valuation_mid": 25000000},
        {"method_name": "pb", "valuation_mid": 32000000},
    ]
    rec = _compute_ai_recommendation(company, methods, 4)
    assert "recommended_method" in rec
    assert "reason" in rec
    assert "summary" in rec
    assert 60 <= rec["confidence"] <= 95


def test_validate_comparable_ids():
    """验证可比公司ID"""
    invalid = validate_comparable_ids(["listed_001", "fake_999"])
    assert "fake_999" in invalid
    assert "listed_001" not in invalid
