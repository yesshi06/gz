"""统一响应模型与错误码测试"""
import re
from app.models.response import generate_trace_id, success_response, APIError


def test_success_response_format(app):
    """成功响应包含 traceId + data"""
    with app.app_context():
        resp, status = success_response({"hello": "world"})
        data = resp.get_json()
        assert status == 200
        assert "traceId" in data
        assert "data" in data
        assert data["data"] == {"hello": "world"}


def test_error_response_format(app):
    """错误响应包含 error 对象及必要字段"""
    with app.app_context():
        err = APIError("COMPANY_NOT_FOUND", details={"company_id": "x"})
        resp, status = err.to_response()
        body = resp.get_json()
        assert status == 404
        assert "error" in body
        assert body["error"]["code"] == "COMPANY_NOT_FOUND"
        assert "message" in body["error"]
        assert "details" in body["error"]
        assert "traceId" in body["error"]


def test_trace_id_generation():
    """traceId 格式为 tr_ 前缀 + 8位hex"""
    tid = generate_trace_id()
    assert tid.startswith("tr_")
    assert re.match(r"^tr_[0-9a-f]{8}$", tid)


def test_error_codes():
    """所有 8 种错误码都存在于 ERROR_MAP"""
    expected_codes = [
        "MISSING_COMPANY_ID", "NO_COMPARABLES", "INVALID_PARAMS",
        "COMPANY_NOT_FOUND", "FINANCIALS_NOT_FOUND", "VALUATION_NOT_FOUND",
        "AI_UNAVAILABLE", "INTERNAL_ERROR",
    ]
    for code in expected_codes:
        assert code in APIError.ERROR_MAP, f"{code} not in ERROR_MAP"


def test_http_status_mapping():
    """错误码 -> HTTP 状态码映射正确"""
    mapping = {
        "MISSING_COMPANY_ID": 400,
        "NO_COMPARABLES": 400,
        "INVALID_PARAMS": 400,
        "COMPANY_NOT_FOUND": 404,
        "FINANCIALS_NOT_FOUND": 404,
        "VALUATION_NOT_FOUND": 404,
        "AI_UNAVAILABLE": 500,
        "INTERNAL_ERROR": 500,
    }
    for code, expected_status in mapping.items():
        err = APIError(code)
        assert err.http_status == expected_status, f"{code} should map to {expected_status}"
