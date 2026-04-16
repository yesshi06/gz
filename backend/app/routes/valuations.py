"""估值路由"""
from flask import Blueprint, request
from app.models.response import success_response, APIError
from app.services import comparable_service, valuation_service

valuations_bp = Blueprint("valuations", __name__)


@valuations_bp.route("/companies/<company_id>/valuations/run", methods=["POST"])
def run_valuation(company_id):
    """POST /api/v1/valuation/companies/<id>/valuations/run — 运行估值计算"""
    try:
        # 前置条件：必须已确认可比公司
        confirmed_ids = comparable_service.get_confirmed_ids(company_id)
        if not confirmed_ids:
            raise APIError("NO_COMPARABLES")

        # 解析参数
        body = request.get_json(force=True, silent=True) or {}
        discount_rate = body.get("dcf_discount_rate", 0.10)
        growth_rate = body.get("dcf_growth_rate", 0.05)
        projection_years = body.get("dcf_projection_years", 5)

        # 参数校验
        if not isinstance(discount_rate, (int, float)) or discount_rate < 0.01 or discount_rate > 0.30:
            raise APIError("INVALID_PARAMS", details={"field": "dcf_discount_rate", "range": "0.01~0.30"})
        if not isinstance(growth_rate, (int, float)) or growth_rate < 0 or growth_rate > 0.15:
            raise APIError("INVALID_PARAMS", details={"field": "dcf_growth_rate", "range": "0~0.15"})
        if not isinstance(projection_years, int) or projection_years < 3 or projection_years > 10:
            raise APIError("INVALID_PARAMS", details={"field": "dcf_projection_years", "range": "3~10"})
        # growth_rate 必须 < discount_rate（DCF 收敛条件）
        if growth_rate >= discount_rate:
            raise APIError("INVALID_PARAMS", details={
                "field": "dcf_growth_rate",
                "range": f"必须小于折现率 {discount_rate}"
            })

        data, err = valuation_service.run_valuation(
            company_id, confirmed_ids,
            dcf_discount_rate=discount_rate,
            dcf_growth_rate=growth_rate,
            dcf_projection_years=projection_years,
        )
        if err == "COMPANY_NOT_FOUND":
            raise APIError("COMPANY_NOT_FOUND", details={"company_id": company_id})
        if err == "FINANCIALS_NOT_FOUND":
            raise APIError("FINANCIALS_NOT_FOUND", details={"company_id": company_id})
        if err:
            raise APIError(err)
        return success_response(data)
    except APIError:
        raise
    except Exception:
        raise APIError("INTERNAL_ERROR")


@valuations_bp.route("/companies/<company_id>/valuations/methods", methods=["GET"])
def get_valuation_methods(company_id):
    """GET /api/v1/valuation/companies/<id>/valuations/methods — 各方法估值详情"""
    try:
        data, err = valuation_service.get_valuation_methods(company_id)
        if err == "COMPANY_NOT_FOUND":
            raise APIError("COMPANY_NOT_FOUND", details={"company_id": company_id})
        if err == "VALUATION_NOT_FOUND":
            raise APIError("VALUATION_NOT_FOUND", details={"company_id": company_id})
        return success_response(data)
    except APIError:
        raise
    except Exception:
        raise APIError("INTERNAL_ERROR")


@valuations_bp.route("/companies/<company_id>/valuations/summary", methods=["GET"])
def get_valuation_summary(company_id):
    """GET /api/v1/valuation/companies/<id>/valuations/summary — 估值结果综合摘要"""
    try:
        data, err = valuation_service.get_valuation_summary(company_id)
        if err == "COMPANY_NOT_FOUND":
            raise APIError("COMPANY_NOT_FOUND", details={"company_id": company_id})
        if err == "VALUATION_NOT_FOUND":
            raise APIError("VALUATION_NOT_FOUND", details={"company_id": company_id})
        return success_response(data)
    except APIError:
        raise
    except Exception:
        raise APIError("INTERNAL_ERROR")
