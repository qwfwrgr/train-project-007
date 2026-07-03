"""
学生信息路由：个人信息、课表、课程
"""
from fastapi import APIRouter, HTTPException, Query
from mcp_client import mcp_client
import logging

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api", tags=["学生信息"])


def _extract(data: dict) -> dict:
    """从 MCP JSON-RPC 响应中提取实际数据"""
    if isinstance(data, dict):
        if "result" in data:
            return data["result"]
        if "error" in data:
            raise HTTPException(status_code=400, detail=str(data["error"]))
    return data



def _parse_schedule_text(text: str) -> list:
    """解析 MCP 返回的课表纯文本为结构化课程列表"""
    import re
    courses = []
    for line in text.split("\n"):
        line = line.strip()
        if not line or "课表" in line and "：" in line:
            continue
        # 匹配: "10:00-11:35 课程名 @ 地点 (教师)"
        m = re.match(r"(\d{1,2}:\d{2})[-~](\d{1,2}:\d{2})\s+(.+?)(?:\s+@\s+(.+?))?(?:\s*\((.+?)\))?\s*$", line)
        if m:
            courses.append({
                "start_time": m.group(1),
                "end_time": m.group(2),
                "name": m.group(3).strip(),
                "location": m.group(4).strip() if m.group(4) else "",
                "teacher": m.group(5).strip() if m.group(5) else "",
            })
        else:
            # 兜底：整行作为课程名
            courses.append({
                "start_time": "",
                "end_time": "",
                "name": line,
                "location": "",
                "teacher": "",
            })
    return courses

@router.get("/student/info")
async def get_student_info(student_id: str = Query(..., description="学生ID")):
    try:
        result = await mcp_client.get_student_info(student_id)
        return _extract(result)
    except Exception as e:
        logger.error(f"获取学生信息失败: {e}")
        raise HTTPException(status_code=500, detail=f"获取学生信息失败: {str(e)}")


@router.get("/schedule/today")
async def get_today_schedule(student_id: str = Query(...)):
    try:
        result = await mcp_client.get_schedule(student_id)
        text = _extract(result) if isinstance(result, dict) else str(result)
        if isinstance(text, str):
            courses = _parse_schedule_text(text)
            return {"courses": courses}
        return {"courses": []}
    except Exception as e:
        logger.error(f"获取今日课表失败: {e}")
        raise HTTPException(status_code=500, detail=f"获取课表失败: {str(e)}")


@router.get("/schedule")
async def get_schedule_by_day(
    student_id: str = Query(...),
    day_of_week: int = Query(None, ge=1, le=7)
):
    try:
        result = await mcp_client.get_schedule(student_id, day_of_week)
        text = _extract(result) if isinstance(result, dict) else str(result)
        if isinstance(text, str):
            courses = _parse_schedule_text(text)
            return {"courses": courses}
        return {"courses": []}
    except Exception as e:
        logger.error(f"获取课表失败: {e}")
        raise HTTPException(status_code=500, detail=f"获取课表失败: {str(e)}")


@router.get("/courses")
async def get_courses(student_id: str = Query(...)):
    try:
        result = await mcp_client.get_courses(student_id)
        text = _extract(result) if isinstance(result, dict) else result
        if isinstance(text, str):
            import re
            courses = []
            for m in re.finditer(r"(\d+)[.\\)\s]+(.+?)(?=\s*[\d+[.\\)]|$)", text):
                courses.append({"id": int(m.group(1)), "name": m.group(2).strip()})
            # Try other patterns if no matches
            if not courses:
                for m in re.finditer(r"(\d+)\s*[.\\)、]\s*(\S+)", text):
                    courses.append({"id": int(m.group(1)), "name": m.group(2).strip()})
            if not courses:
                # 看是否有冒号分割的课程名
                for line in text.split("\n"):
                    line = line.strip()
                    if "：" in line and ("课程" in line or "课" in line):
                        continue
                    if line and not line.startswith("❌") and not line.startswith("未"):
                        parts = line.split(" ")
                        for p in parts:
                            if p and not p.startswith("📚") and not p.startswith("ID"):
                                courses.append({"id": 0, "name": p.strip()})
            return {"courses": courses}
        return _extract(result)
    except Exception as e:
        logger.error(f"获取课程失败: {e}")
        raise HTTPException(status_code=500, detail=f"获取课程失败: {str(e)}")
