"""
请假路由
"""
from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel
from mcp_client import mcp_client
from database.database import get_db
import logging

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/leave", tags=["请假"])


class LeaveRequest(BaseModel):
    student_id: str
    course_id: int
    reason: str


def _extract(data: dict) -> dict:
    if isinstance(data, dict):
        if "result" in data:
            return data["result"]
        if "error" in data:
            raise HTTPException(status_code=400, detail=str(data["error"]))
    return data


@router.post("")
async def apply_leave(data: LeaveRequest):
    try:
        result = await mcp_client.apply_leave(
            data.student_id, data.course_id, data.reason
        )
        actual = _extract(result)
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute(
            "INSERT INTO operation_logs (action_type, content, result) VALUES (?, ?, ?)",
            ("leave", f"课程ID: {data.course_id}, 原因: {data.reason}", str(actual))
        )
        conn.commit()
        conn.close()
        return actual
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"请假失败: {e}")
        raise HTTPException(status_code=500, detail=f"请假失败: {str(e)}")


@router.get("/records")
async def get_leave_records(student_id: str = Query(...)):
    """获取请假记录（从本地数据库查询）"""
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute(
        "SELECT * FROM operation_logs WHERE action_type='leave' ORDER BY id DESC LIMIT 50"
    )
    rows = [dict(r) for r in cursor.fetchall()]
    conn.close()
    return {"records": rows}
