"""公司 API 测试"""
PREFIX = "/api/v1/valuation"


def test_get_companies_default(client):
    """默认参数返回公司列表"""
    resp = client.get(f"{PREFIX}/companies")
    assert resp.status_code == 200
    data = resp.get_json()["data"]
    assert "total" in data
    assert "companies" in data
    assert isinstance(data["companies"], list)
    assert data["page"] == 1
    assert data["page_size"] == 20


def test_get_companies_search_keyword(client):
    """keyword 搜索过滤"""
    resp = client.get(f"{PREFIX}/companies?keyword=字节")
    data = resp.get_json()["data"]
    assert data["total"] >= 1
    for c in data["companies"]:
        assert "字节" in c["name"]


def test_get_companies_filter_industry(client):
    """industry 筛选"""
    resp = client.get(f"{PREFIX}/companies?industry=互联网")
    data = resp.get_json()["data"]
    for c in data["companies"]:
        assert c["industry"] == "互联网"


def test_get_companies_pagination(client):
    """分页参数"""
    resp = client.get(f"{PREFIX}/companies?page=1&page_size=2")
    data = resp.get_json()["data"]
    assert data["page"] == 1
    assert data["page_size"] == 2
    assert len(data["companies"]) <= 2


def test_get_companies_invalid_page(client):
    """非法页码默认为 1"""
    resp = client.get(f"{PREFIX}/companies?page=abc")
    assert resp.status_code == 200
    data = resp.get_json()["data"]
    assert data["page"] == 1


def test_get_companies_invalid_page_size(client):
    """page_size 超范围默认为 20"""
    resp = client.get(f"{PREFIX}/companies?page_size=999")
    assert resp.status_code == 200
    data = resp.get_json()["data"]
    assert data["page_size"] == 20


def test_get_companies_negative_page(client):
    """负数页码默认为 1"""
    resp = client.get(f"{PREFIX}/companies?page=-5")
    assert resp.status_code == 200
    data = resp.get_json()["data"]
    assert data["page"] == 1


def test_get_companies_empty_keyword(client):
    """空字符串 keyword 等同未传"""
    resp = client.get(f"{PREFIX}/companies?keyword=")
    assert resp.status_code == 200
    data = resp.get_json()["data"]
    assert data["total"] >= 1


def test_get_statistics(client):
    """统计数据完整性"""
    resp = client.get(f"{PREFIX}/statistics")
    assert resp.status_code == 200
    data = resp.get_json()["data"]
    required_keys = [
        "total_companies", "valued_companies", "valued_ratio",
        "total_industries", "industry_groups",
        "weekly_new_companies", "weekly_new_delta",
        "industry_distribution", "valuation_status", "industry_avg_pe",
    ]
    for key in required_keys:
        assert key in data, f"missing key: {key}"
    assert isinstance(data["industry_distribution"], list)
    assert "valued" in data["valuation_status"]
    assert "not_valued" in data["valuation_status"]


def test_get_company_detail(client):
    """公司详情正常返回"""
    resp = client.get(f"{PREFIX}/companies/comp_001")
    assert resp.status_code == 200
    data = resp.get_json()["data"]
    assert data["company_id"] == "comp_001"
    assert "name" in data
    assert "industry" in data
    assert "industry_info" in data
    assert "avg_pe" in data["industry_info"]


def test_get_company_not_found(client):
    """公司不存在返回 404"""
    resp = client.get(f"{PREFIX}/companies/nonexistent_999")
    assert resp.status_code == 404
    body = resp.get_json()
    assert body["error"]["code"] == "COMPANY_NOT_FOUND"


def test_get_financials(client):
    """财务数据正常返回"""
    resp = client.get(f"{PREFIX}/companies/comp_001/financials")
    assert resp.status_code == 200
    data = resp.get_json()["data"]
    assert data["company_id"] == "comp_001"
    assert "latest_summary" in data
    assert "financials" in data
    assert "ratios" in data
    assert "industry_avg_ratios" in data


def test_get_financials_company_not_found(client):
    """公司不存在时财务接口返回 404"""
    resp = client.get(f"{PREFIX}/companies/nonexistent_999/financials")
    assert resp.status_code == 404
    body = resp.get_json()
    assert body["error"]["code"] == "COMPANY_NOT_FOUND"


def test_response_format(client):
    """验证 traceId + data 格式"""
    resp = client.get(f"{PREFIX}/companies")
    body = resp.get_json()
    assert "traceId" in body
    assert body["traceId"].startswith("tr_")
    assert "data" in body
