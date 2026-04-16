"""可比公司 API 测试"""
import json

PREFIX = "/api/v1/valuation"


def test_recommend_comparables(client):
    """AI推荐正常返回"""
    resp = client.post(f"{PREFIX}/companies/comp_001/comparables/recommend")
    assert resp.status_code == 200
    data = resp.get_json()["data"]
    assert data["company_id"] == "comp_001"
    assert "recommendations" in data
    assert len(data["recommendations"]) > 0
    assert "prompt_summary" in data


def test_recommend_company_not_found(client):
    """公司不存在"""
    resp = client.post(f"{PREFIX}/companies/nonexistent/comparables/recommend")
    assert resp.status_code == 404
    assert resp.get_json()["error"]["code"] == "COMPANY_NOT_FOUND"


def test_recommend_has_similarity_dimensions(client):
    """相似度5维度完整"""
    resp = client.post(f"{PREFIX}/companies/comp_001/comparables/recommend")
    data = resp.get_json()["data"]
    rec = data["recommendations"][0]
    assert "similarity_score" in rec
    dims = rec["similarity_dimensions"]
    for dim in ["industry", "scale", "business_model", "profitability", "growth"]:
        assert dim in dims, f"missing dimension: {dim}"
        assert 0 <= dims[dim] <= 100


def test_search_candidates(client):
    """候选搜索"""
    resp = client.get(f"{PREFIX}/companies/comp_001/comparables/candidates")
    assert resp.status_code == 200
    data = resp.get_json()["data"]
    assert "candidates" in data
    assert len(data["candidates"]) > 0


def test_search_candidates_with_keyword(client):
    """按关键字搜索"""
    resp = client.get(f"{PREFIX}/companies/comp_001/comparables/candidates?keyword=腾讯")
    data = resp.get_json()["data"]
    for c in data["candidates"]:
        assert "腾讯" in c["name"].lower() or "腾讯" in c["name"]


def test_search_candidates_company_not_found(client):
    """候选搜索 - 公司不存在"""
    resp = client.get(f"{PREFIX}/companies/nonexistent/comparables/candidates")
    assert resp.status_code == 404


def test_search_candidates_invalid_limit(client):
    """limit 超范围默认为 20"""
    resp = client.get(f"{PREFIX}/companies/comp_001/comparables/candidates?limit=999")
    assert resp.status_code == 200


def test_confirm_comparables(client):
    """确认可比公司"""
    resp = client.put(
        f"{PREFIX}/companies/comp_001/comparables",
        data=json.dumps({"comparable_ids": ["listed_001", "listed_002"]}),
        content_type="application/json",
    )
    assert resp.status_code == 200
    data = resp.get_json()["data"]
    assert data["confirmed_count"] == 2
    assert "listed_001" in data["comparable_ids"]


def test_confirm_empty_list(client):
    """空列表返回 400"""
    resp = client.put(
        f"{PREFIX}/companies/comp_001/comparables",
        data=json.dumps({"comparable_ids": []}),
        content_type="application/json",
    )
    assert resp.status_code == 400
    assert resp.get_json()["error"]["code"] == "INVALID_PARAMS"


def test_confirm_too_many(client):
    """超过10个返回 400"""
    ids = [f"listed_{i:03d}" for i in range(1, 12)]
    resp = client.put(
        f"{PREFIX}/companies/comp_001/comparables",
        data=json.dumps({"comparable_ids": ids}),
        content_type="application/json",
    )
    assert resp.status_code == 400
    assert resp.get_json()["error"]["code"] == "INVALID_PARAMS"


def test_confirm_invalid_ids(client):
    """无效ID返回 400"""
    resp = client.put(
        f"{PREFIX}/companies/comp_001/comparables",
        data=json.dumps({"comparable_ids": ["invalid_xxx"]}),
        content_type="application/json",
    )
    assert resp.status_code == 400
    body = resp.get_json()
    assert body["error"]["code"] == "INVALID_PARAMS"
    assert "invalid_ids" in body["error"]["details"]


def test_confirm_missing_field(client):
    """缺少 comparable_ids 字段返回 400"""
    resp = client.put(
        f"{PREFIX}/companies/comp_001/comparables",
        data=json.dumps({}),
        content_type="application/json",
    )
    assert resp.status_code == 400
    assert resp.get_json()["error"]["code"] == "INVALID_PARAMS"


def test_get_confirmed_comparables(client):
    """获取已确认列表"""
    # 先确认
    client.put(
        f"{PREFIX}/companies/comp_001/comparables",
        data=json.dumps({"comparable_ids": ["listed_001", "listed_003"]}),
        content_type="application/json",
    )
    resp = client.get(f"{PREFIX}/companies/comp_001/comparables")
    assert resp.status_code == 200
    data = resp.get_json()["data"]
    assert data["company_id"] == "comp_001"
    assert len(data["comparables"]) == 2


def test_get_confirmed_empty(client):
    """未确认时返回空列表"""
    resp = client.get(f"{PREFIX}/companies/comp_002/comparables")
    assert resp.status_code == 200
    data = resp.get_json()["data"]
    assert data["comparables"] == []
