"""估值 API 测试"""
import json

PREFIX = "/api/v1/valuation"


def _setup_comparables(client, company_id="comp_001"):
    """辅助函数：确认可比公司（估值前置条件）"""
    client.put(
        f"{PREFIX}/companies/{company_id}/comparables",
        data=json.dumps({"comparable_ids": ["listed_001", "listed_002", "listed_003", "listed_004"]}),
        content_type="application/json",
    )


def test_run_valuation(client):
    """正常运行估值"""
    _setup_comparables(client)
    resp = client.post(
        f"{PREFIX}/companies/comp_001/valuations/run",
        data=json.dumps({}),
        content_type="application/json",
    )
    assert resp.status_code == 200
    data = resp.get_json()["data"]
    assert data["company_id"] == "comp_001"
    assert data["methods_computed"] == 3
    assert "pe_comparable" in data["methods"]
    assert "dcf" in data["methods"]
    assert "pb" in data["methods"]


def test_run_without_comparables(client):
    """未确认可比公司返回 400"""
    resp = client.post(
        f"{PREFIX}/companies/comp_003/valuations/run",
        data=json.dumps({}),
        content_type="application/json",
    )
    assert resp.status_code == 400
    assert resp.get_json()["error"]["code"] == "NO_COMPARABLES"


def test_run_invalid_discount_rate(client):
    """discount_rate 超范围返回 400"""
    _setup_comparables(client)
    resp = client.post(
        f"{PREFIX}/companies/comp_001/valuations/run",
        data=json.dumps({"dcf_discount_rate": 0.50}),
        content_type="application/json",
    )
    assert resp.status_code == 400
    assert resp.get_json()["error"]["code"] == "INVALID_PARAMS"


def test_run_invalid_growth_rate(client):
    """growth_rate 超范围返回 400"""
    _setup_comparables(client)
    resp = client.post(
        f"{PREFIX}/companies/comp_001/valuations/run",
        data=json.dumps({"dcf_growth_rate": 0.20}),
        content_type="application/json",
    )
    assert resp.status_code == 400
    assert resp.get_json()["error"]["code"] == "INVALID_PARAMS"


def test_run_invalid_projection_years(client):
    """projection_years 超范围返回 400"""
    _setup_comparables(client)
    resp = client.post(
        f"{PREFIX}/companies/comp_001/valuations/run",
        data=json.dumps({"dcf_projection_years": 20}),
        content_type="application/json",
    )
    assert resp.status_code == 400
    assert resp.get_json()["error"]["code"] == "INVALID_PARAMS"


def test_run_growth_ge_discount(client):
    """growth_rate >= discount_rate 返回 400"""
    _setup_comparables(client)
    resp = client.post(
        f"{PREFIX}/companies/comp_001/valuations/run",
        data=json.dumps({"dcf_discount_rate": 0.05, "dcf_growth_rate": 0.05}),
        content_type="application/json",
    )
    assert resp.status_code == 400
    assert resp.get_json()["error"]["code"] == "INVALID_PARAMS"


def test_get_methods(client):
    """获取估值方法详情"""
    _setup_comparables(client)
    client.post(
        f"{PREFIX}/companies/comp_001/valuations/run",
        data=json.dumps({}),
        content_type="application/json",
    )
    resp = client.get(f"{PREFIX}/companies/comp_001/valuations/methods")
    assert resp.status_code == 200
    data = resp.get_json()["data"]
    assert data["company_id"] == "comp_001"
    assert "methods" in data
    assert len(data["methods"]) == 3
    assert "dcf_projection" in data
    assert "comparable_scatter" in data


def test_get_methods_not_found(client):
    """未运行估值返回 404"""
    resp = client.get(f"{PREFIX}/companies/comp_004/valuations/methods")
    assert resp.status_code == 404
    assert resp.get_json()["error"]["code"] == "VALUATION_NOT_FOUND"


def test_get_methods_company_not_found(client):
    """公司不存在返回 404"""
    resp = client.get(f"{PREFIX}/companies/nonexistent/valuations/methods")
    assert resp.status_code == 404
    assert resp.get_json()["error"]["code"] == "COMPANY_NOT_FOUND"


def test_get_summary(client):
    """获取估值摘要"""
    _setup_comparables(client)
    client.post(
        f"{PREFIX}/companies/comp_001/valuations/run",
        data=json.dumps({}),
        content_type="application/json",
    )
    resp = client.get(f"{PREFIX}/companies/comp_001/valuations/summary")
    assert resp.status_code == 200
    data = resp.get_json()["data"]
    assert data["company_id"] == "comp_001"
    assert "valuation_center" in data
    assert "methods_summary" in data
    assert "ai_recommendation" in data
    assert "sensitivity_analysis" in data
    assert "confidence_scores" in data


def test_get_summary_not_found(client):
    """未运行估值返回 404"""
    resp = client.get(f"{PREFIX}/companies/comp_005/valuations/summary")
    assert resp.status_code == 404
    assert resp.get_json()["error"]["code"] == "VALUATION_NOT_FOUND"


def test_dcf_custom_params(client):
    """DCF 自定义参数"""
    _setup_comparables(client)
    resp = client.post(
        f"{PREFIX}/companies/comp_001/valuations/run",
        data=json.dumps({
            "dcf_discount_rate": 0.12,
            "dcf_growth_rate": 0.03,
            "dcf_projection_years": 7,
        }),
        content_type="application/json",
    )
    assert resp.status_code == 200
    data = resp.get_json()["data"]
    assert data["methods_computed"] == 3

    # 验证 DCF 参数已生效
    methods_resp = client.get(f"{PREFIX}/companies/comp_001/valuations/methods")
    methods_data = methods_resp.get_json()["data"]
    dcf_proj = methods_data["dcf_projection"]
    assert dcf_proj["discount_rate"] == 0.12
    assert dcf_proj["growth_rate"] == 0.03
    assert dcf_proj["projection_years"] == 7


def test_valuation_center_weight(client):
    """估值中枢权重验证"""
    _setup_comparables(client)
    client.post(
        f"{PREFIX}/companies/comp_001/valuations/run",
        data=json.dumps({}),
        content_type="application/json",
    )
    resp = client.get(f"{PREFIX}/companies/comp_001/valuations/summary")
    data = resp.get_json()["data"]

    # 权重检查
    weight_sum = sum(m["weight"] for m in data["methods_summary"])
    assert weight_sum == 100

    # 估值中枢不为零
    assert data["valuation_center"] > 0
