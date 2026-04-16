"""M2-VAL 公司估值系统 - Flask App 工厂"""
from flask import Flask
from flask_cors import CORS


def create_app():
    app = Flask(__name__)
    CORS(app, supports_credentials=True)

    # 注册蓝图
    from app.routes.companies import companies_bp
    from app.routes.comparables import comparables_bp
    from app.routes.valuations import valuations_bp

    app.register_blueprint(companies_bp, url_prefix="/api/v1/valuation")
    app.register_blueprint(comparables_bp, url_prefix="/api/v1/valuation")
    app.register_blueprint(valuations_bp, url_prefix="/api/v1/valuation")

    # 注册全局错误处理
    from app.models.response import register_error_handlers
    register_error_handlers(app)

    return app
