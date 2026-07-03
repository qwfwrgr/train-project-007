"""
作业路由
"""
from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel
from mcp_client import mcp_client
from database.database import get_db
import logging

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/homeworks", tags=["作业"])


class HomeworkSubmitRequest(BaseModel):
    student_id: str
    homework_id: int
    content: str


def _extract(data: dict) -> dict:
    if isinstance(data, dict):
        if "result" in data:
            return data["result"]
        if "error" in data:
            raise HTTPException(status_code=400, detail=str(data["error"]))
    return data


@router.get("/pending")
async def get_pending_homeworks(student_id: str = Query(...)):
    try:
        result = await mcp_client.get_pending_homeworks(student_id)
        return _extract(result)
    except Exception as e:
        logger.error(f"获取待交作业失败: {e}")
        raise HTTPException(status_code=500, detail=f"获取待交作业失败: {str(e)}")


@router.get("/all")
async def get_all_homeworks(student_id: str = Query(...)):
    try:
        result = await mcp_client.get_all_homeworks(student_id)
        return _extract(result)
    except Exception as e:
        logger.error(f"获取全部作业失败: {e}")
        raise HTTPException(status_code=500, detail=f"获取全部作业失败: {str(e)}")


@router.get("/{homework_id}")
async def get_homework_detail(homework_id: int, student_id: str = Query(...)):
    try:
        result = await mcp_client.get_homework_detail(homework_id, student_id)
        return _extract(result)
    except Exception as e:
        logger.error(f"获取作业详情失败: {e}")
        raise HTTPException(status_code=500, detail=f"获取作业详情失败: {str(e)}")


@router.post("/submit")
async def submit_homework(data: HomeworkSubmitRequest):
    try:
        result = await mcp_client.submit_homework(
            data.student_id, data.homework_id, data.content
        )
        actual = _extract(result)
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute(
            "INSERT INTO operation_logs (action_type, content, result) VALUES (?, ?, ?)",
            ("homework_submit", f"作业ID: {data.homework_id}", str(actual))
        )
        conn.commit()
        conn.close()
        return actual
    except Exception as e:
        logger.error(f"提交作业失败: {e}")
        raise HTTPException(status_code=500, detail=f"提交作业失败: {str(e)}")


@router.get("/grades/all")
async def get_homework_grades(student_id: str = Query(...)):
    try:
        result = await mcp_client.get_homework_grades(student_id)
        return _extract(result)
    except Exception as e:
        logger.error(f"获取作业成绩失败: {e}")
        raise HTTPException(status_code=500, detail=f"获取作业成绩失败: {str(e)}")
