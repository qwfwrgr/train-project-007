"""
🎒 学生端后端 — FastAPI 入口
通过 MCP 协议对接校园端，删除所有 Mock 数据
"""
import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from database.database import init_db
from mcp_client import mcp_client

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """应用生命周期"""
    logger.info("🚀 学生端后端启动中...")
    # 初始化本地数据库
    init_db()
    logger.info("✅ 本地数据库初始化完成")

    # 尝试连接校园端 MCP
    mcp_ok = await mcp_client.connect()
    if mcp_ok:
        logger.info(f"✅ MCP 连接成功, session: {mcp_client.session_id}")
    else:
        logger.warning("⚠️  MCP 连接失败，功能不可用（可调用 /api/mcp/reconnect 重试）")

    yield

    logger.info("👋 学生端后端关闭")


app = FastAPI(
    title="学生端后端",
    description="学生端 FastAPI 后端 — 对接校园端 MCP（无 Mock 数据）",
    version="1.0.0",
    lifespan=lifespan,
)

# CORS 配置（允许前端跨域访问）
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# 注册路由
from router import auth, student, checkin, homework, leave, local, notification, chat
app.include_router(auth.router)
app.include_router(student.router)
app.include_router(checkin.router)
app.include_router(homework.router)
app.include_router(leave.router)
app.include_router(local.router)
app.include_router(notification.router)
app.include_router(chat.router)


@app.get("/api/health")
async def api_health():
    return {
        "status": "ok",
        "service": "学生端后端",
        "mcp_connected": mcp_client.session_id is not None,
        "mcp_authenticated": mcp_client.is_authenticated,
        "current_user": mcp_client.current_name or None,
    }


@app.get("/health")
async def health():
    return {
        "status": "ok",
        "service": "学生端后端",
        "mcp_connected": mcp_client.session_id is not None,
        "mcp_authenticated": mcp_client.is_authenticated,
    }


@app.post("/api/mcp/reconnect")
async def mcp_reconnect():
    """手动触发 MCP 重连"""
    mcp_ok = await mcp_client.connect()
    return {
        "success": mcp_ok,
        "session_id": mcp_client.session_id,
        "message": "MCP 重连成功" if mcp_ok else "MCP 重连失败，请检查校园端服务是否启动",
    }


@app.post("/api/upload")
async def upload_file(file: bytes, filename: str = "", upload_type: str = "homework"):
    """上传文件（图片/PDF/文档），返回文件URL"""
    import base64
    if not filename:
        return {"success": False, "message": "请提供文件名"}
    file_b64 = base64.b64encode(file).decode("utf-8")
    try:
        result = await mcp_client.upload_file(file_b64, filename, upload_type)
        return {"success": True, "url": result, "filename": filename}
    except Exception as e:
        return {"success": False, "message": f"上传失败: {str(e)}"}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8003, reload=True)
