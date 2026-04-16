"""公司相关路由"""
from flask import Blueprint, request
from app.models.response import success_response, APIError
from app.services import company_service

companies_bp = Blueprint("companies", __name__)


@companies_bp.route("/companies", methods=["GET"])
def list_companies():
    """GET /api/v1/valuation/companies — 公司列表"""
    try:
        keyword = request.args.get("keyword", "").strip() or None
        industry = request.args.get("industry", "").strip() or None

        # page: 正整数，非法值默认为 1
        try:
            page = int(request.args.get("page", 1))
        except (TypeError, ValueError):
            page = 1
        if page < 1:
            page = 1

        # page_size: 1~100，非法值默认为 20
        try:
            page_size = int(request.args.get("page_size", 20))
        except (TypeError, ValueError):
            page_size = 20
        if page_size < 1 or page_size > 100:
            page_size = 20

        data = company_service.get_companies(keyword=keyword, industry=industry, page=page, page_size=page_size)
        return success_response(data)
    except APIError:
        raise
    except Exception:
        raise APIError("INTERNAL_ERROR")


@companies_bp.route("/statistics", methods=["GET"])
def get_statistics():
    """GET /api/v1/valuation/statistics — 公司列表页统计与图表数据"""
    try:
        data = company_service.get_statistics()
        return success_response(data)
    except APIError:
        raise
    except Exception:
        raise APIError("INTERNAL_ERROR")


@companies_bp.route("/companies/<company_id>", methods=["GET"])
def get_company_detail(company_id):
    """GET /api/v1/valuation/companies/<id> — 公司详情与行业信息"""
    try:
        data = company_service.get_company_detail(company_id)
        if data is None:
            raise APIError("COMPANY_NOT_FOUND", details={"company_id": company_id})
        return success_response(data)
    except APIError:
        raise
    except Exception:
        raise APIError("INTERNAL_ERROR")


@companies_bp.route("/companies/<company_id>/financials", methods=["GET"])
def get_company_financials(company_id):
    """GET /api/v1/valuation/companies/<id>/financials — 财务时序数据与财务比率"""
    try:
        data, error = company_service.get_company_financials(company_id)
        if error == "COMPANY_NOT_FOUND":
            raise APIError("COMPANY_NOT_FOUND", details={"company_id": company_id})
        if error == "FINANCIALS_NOT_FOUND":
            raise APIError("FINANCIALS_NOT_FOUND", details={"company_id": company_id})
        return success_response(data)
    except APIError:
        raise
    except Exception:
        raise APIError("INTERNAL_ERROR")
