"""
签到路由
"""
from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel
from mcp_client import mcp_client
from database.database import get_db
import logging

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/checkin", tags=["签到"])


class CheckinRequest(BaseModel):
    student_id: str


def _extract(data: dict) -> dict:
    if isinstance(data, dict):
        if "result" in data:
            return data["result"]
        if "error" in data:
            raise HTTPException(status_code=400, detail=str(data["error"]))
    return data


@router.post("")
async def do_checkin(data: CheckinRequest):
    try:
        result = await mcp_client.do_checkin(data.student_id)
        actual = _extract(result)
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute(
            "INSERT INTO operation_logs (action_type, content, result) VALUES (?, ?, ?)",
            ("checkin", "自动签到", str(actual))
        )
        conn.commit()
        conn.close()
        return actual
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"签到失败: {e}")
        raise HTTPException(status_code=500, detail=f"签到失败: {str(e)}")


@router.get("/records")
async def get_checkin_records(student_id: str = Query(...), days: int = Query(7, description="查询天数(默认7天)")):
    try:
        result = await mcp_client.get_checkin_records(student_id, days)
        return _extract(result)
    except Exception as e:
        logger.error(f"获取签到记录失败: {e}")
        raise HTTPException(status_code=500, detail=f"获取签到记录失败: {str(e)}")


@router.get("/stats")
async def get_checkin_stats(student_id: str = Query(...), days: int = Query(30, description="统计天数(默认30天)")):
    try:
        result = await mcp_client.get_checkin_stats(student_id, days)
        return _extract(result)
    except Exception as e:
        logger.error(f"获取出勤统计失败: {e}")
        raise HTTPException(status_code=500, detail=f"获取出勤统计失败: {str(e)}")
