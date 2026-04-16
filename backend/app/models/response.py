"""统一响应模型与错误处理"""
import uuid
from flask import jsonify


def generate_trace_id():
    """生成链路追踪 ID"""
    return f"tr_{uuid.uuid4().hex[:8]}"


def success_response(data):
    """构建统一成功响应"""
    return jsonify({
        "traceId": generate_trace_id(),
        "data": data
    }), 200


class APIError(Exception):
    """自定义 API 错误"""

    ERROR_MAP = {
        "MISSING_COMPANY_ID": (400, "company_id 为空"),
        "NO_COMPARABLES": (400, "未确认可比公司即发起估值计算"),
        "INVALID_PARAMS": (400, "参数超出合理范围"),
        "COMPANY_NOT_FOUND": (404, "公司不存在"),
        "FINANCIALS_NOT_FOUND": (404, "未找到该公司的预置财务数据"),
        "VALUATION_NOT_FOUND": (404, "尚未生成估值结果"),
        "AI_UNAVAILABLE": (500, "AI 推荐服务不可用"),
        "INTERNAL_ERROR": (500, "服务内部错误"),
    }

    def __init__(self, code, details=None, message=None):
        super().__init__()
        self.code = code
        self.details = details or {}
        http_status, default_msg = self.ERROR_MAP.get(code, (500, "未知错误"))
        self.http_status = http_status
        self.message = message or default_msg

    def to_response(self):
        return jsonify({
            "error": {
                "code": self.code,
                "message": self.message,
                "details": self.details,
                "traceId": generate_trace_id(),
            }
        }), self.http_status


def register_error_handlers(app):
    """注册全局错误处理器"""

    @app.errorhandler(APIError)
    def handle_api_error(error):
        return error.to_response()

    @app.errorhandler(400)
    def handle_bad_request(_):
        return APIError("INVALID_PARAMS", message="请求参数解析失败").to_response()

    @app.errorhandler(404)
    def handle_not_found(_):
        return APIError("COMPANY_NOT_FOUND", message="请求的资源不存在").to_response()

    @app.errorhandler(500)
    def handle_internal_error(_):
        return APIError("INTERNAL_ERROR").to_response()
