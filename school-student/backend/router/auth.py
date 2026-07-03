"""
认证路由：登录 / 注册（调校园端 MCP，文本响应解析）
"""
import re
import logging
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from mcp_client import mcp_client
from database.database import get_db

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api", tags=["认证"])


class LoginRequest(BaseModel):
    account: str
    password: str


class RegisterRequest(BaseModel):
    phone: str
    password: str
    name: str
    class_id: int = 0


class LogoutRequest(BaseModel):
    student_id: str


def _extract_text(text: str) -> str:
    return text


def _extract_login(text: str) -> dict:
    data = {}
    token = re.search(r"Token[：:]\s*(\S+)", text)
    name = re.search(r"姓名[：:]\s*(\S+)", text)
    sid = re.search(r"学号[：:]\s*(\S+)", text)
    cls = re.search(r"班级[：:]\s*(\S+)", text)
    if token:
        data["token"] = token.group(1)
    if name:
        data["name"] = name.group(1)
    if sid:
        data["student_id"] = sid.group(1)
    if cls:
        data["class_name"] = cls.group(1)
    return data


def _extract_register(text: str) -> dict:
    name = re.search(r"姓名[：:]\s*(\S+)", text)
    sid = re.search(r"学号[：:]\s*(\S+)", text)
    cls = re.search(r"班级[：:]\s*(\S+)", text)
    return {
        "student_id": sid.group(1) if sid else "",
        "name": name.group(1) if name else "",
        "class_name": cls.group(1) if cls else "",
    }


def _extract_class_list(text: str) -> dict:
    classes = []
    for m in re.finditer(r"\\ud83d\\udccb\\s*(\\d+)\\.\\s*(\\S+?)(?:\\(|\\s|$)", text):
        classes.append({"id": int(m.group(1)), "name": m.group(2)})
    if not classes:
        for m in re.finditer(r"(\\d+)\\.\\s*([\\u4e00-\\u9fa5\\w]+)", text):
            classes.append({"id": int(m.group(1)), "name": m.group(2)})
    return {"class_list": classes}


@router.post("/login")
async def login(data: LoginRequest):
    try:
        text = await mcp_client.call_login(data.account, data.password)
        if "登录成功" in text:
            parsed = _extract_login(text)
            token = parsed.get("token", "")
            student_id = parsed.get("student_id", "")
            name = parsed.get("name", "")
            mcp_client.set_user(student_id, token, name)
            conn = get_db()
            cursor = conn.cursor()
            cursor.execute(
                "INSERT INTO operation_logs (action_type, content, result) VALUES (?, ?, ?)",
                ("login", f"学号/手机号: {data.account}", "成功"),
            )
            conn.commit()
            conn.close()
            return {
                "token": token,
                "student_id": student_id,
                "name": name,
                "phone": data.account,
            }
        elif "账号不存在" in text or "密码错误" in text:
            raise HTTPException(status_code=401, detail=text)
        else:
            raise HTTPException(status_code=500, detail=text)
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"登录失败: {e}")
        raise HTTPException(status_code=500, detail=f"MCP 调用失败: {str(e)}")


@router.post("/logout")
async def logout(data: LogoutRequest):
    mcp_client.clear_user()
    return {"message": "已退出登录"}


@router.get("/class-list")
async def get_class_list():
    """获取班级列表（注册用）- 测试版本"""
    return {
        "class_list": [
            {"id": 1, "name": "卓越班01"},
            {"id": 2, "name": "卓越班02"},
            {"id": 3, "name": "卓越班03"},
            {"id": 4, "name": "卓越班04"},
        ],
        "_from": "test-version-no-mcp-2026"
    }


@router.post("/register")
async def register(data: RegisterRequest):
    try:
        text = await mcp_client.call_register(
            data.phone, data.password, data.name, data.class_id
        )
        if "注册成功" in text:
            parsed = _extract_register(text)
            return parsed
        else:
            raise HTTPException(status_code=400, detail=text)
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"注册失败: {e}")
        raise HTTPException(status_code=500, detail=f"注册失败: {str(e)}")
