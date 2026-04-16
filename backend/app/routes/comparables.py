"""可比公司路由"""
from flask import Blueprint, request
from app.models.response import success_response, APIError
from app.services import comparable_service

comparables_bp = Blueprint("comparables", __name__)


@comparables_bp.route("/companies/<company_id>/comparables/recommend", methods=["POST"])
def recommend_comparables(company_id):
    """POST /api/v1/valuation/companies/<id>/comparables/recommend — AI推荐可比公司"""
    try:
        data, err = comparable_service.recommend_comparables(company_id)
        if err == "COMPANY_NOT_FOUND":
            raise APIError("COMPANY_NOT_FOUND", details={"company_id": company_id})
        return success_response(data)
    except APIError:
        raise
    except Exception:
        raise APIError("INTERNAL_ERROR")


@comparables_bp.route("/companies/<company_id>/comparables/candidates", methods=["GET"])
def get_candidates(company_id):
    """GET /api/v1/valuation/companies/<id>/comparables/candidates — 候选搜索"""
    try:
        keyword = request.args.get("keyword", "").strip() or None
        industry = request.args.get("industry", "").strip() or None

        # limit: 1~50，非法值默认为 20
        try:
            limit = int(request.args.get("limit", 20))
        except (TypeError, ValueError):
            limit = 20
        if limit < 1 or limit > 50:
            limit = 20

        data, err = comparable_service.get_candidates(company_id, keyword=keyword, industry=industry, limit=limit)
        if err == "COMPANY_NOT_FOUND":
            raise APIError("COMPANY_NOT_FOUND", details={"company_id": company_id})
        return success_response(data)
    except APIError:
        raise
    except Exception:
        raise APIError("INTERNAL_ERROR")


@comparables_bp.route("/companies/<company_id>/comparables", methods=["PUT"])
def confirm_comparables(company_id):
    """PUT /api/v1/valuation/companies/<id>/comparables — 确认可比公司列表"""
    try:
        body = request.get_json(force=True, silent=True) or {}
        comparable_ids = body.get("comparable_ids")

        # 缺少 comparable_ids 或不是列表
        if comparable_ids is None or not isinstance(comparable_ids, list):
            raise APIError("INVALID_PARAMS", details={"field": "comparable_ids", "message": "comparable_ids 为必填数组"})
        # 空数组
        if len(comparable_ids) < 1:
            raise APIError("INVALID_PARAMS", details={"field": "comparable_ids", "message": "comparable_ids 不能为空"})
        # 超过 10 个
        if len(comparable_ids) > 10:
            raise APIError("INVALID_PARAMS", details={"field": "comparable_ids", "message": "comparable_ids 长度不能超过10"})
        # 验证所有 ID 是否有效
        invalid_ids = comparable_service.validate_comparable_ids(comparable_ids)
        if invalid_ids:
            raise APIError("INVALID_PARAMS", details={"field": "comparable_ids", "invalid_ids": invalid_ids, "message": "包含无效的可比公司ID"})

        data, err = comparable_service.confirm_comparables(company_id, comparable_ids)
        if err == "COMPANY_NOT_FOUND":
            raise APIError("COMPANY_NOT_FOUND", details={"company_id": company_id})
        return success_response(data)
    except APIError:
        raise
    except Exception:
        raise APIError("INTERNAL_ERROR")


@comparables_bp.route("/companies/<company_id>/comparables", methods=["GET"])
def get_confirmed_comparables(company_id):
    """GET /api/v1/valuation/companies/<id>/comparables — 已确认可比公司及指标"""
    try:
        data, err = comparable_service.get_confirmed_comparables(company_id)
        if err == "COMPANY_NOT_FOUND":
            raise APIError("COMPANY_NOT_FOUND", details={"company_id": company_id})
        return success_response(data)
    except APIError:
        raise
    except Exception:
        raise APIError("INTERNAL_ERROR")
