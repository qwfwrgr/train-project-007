"""
通知与公告路由 — 从 MCP 获取，SQLite 缓存去重 + is_read 标记
新增: source 字段区分通知/公告，class_id 正则改进，公告历史接口
"""
import re
import json
import logging
from fastapi import APIRouter, HTTPException, Query
from mcp_client import mcp_client
from database.database import get_db

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api", tags=["通知公告"])


# ── 辅助函数 ──────────────────────────────────────────

_NOTIF_ICON = {"grade": "📝", "leave": "📋", "announcement": "📢", "notification": "🔔"}


def _parse_notif_type(title: str, content: str) -> str:
    text = (content or "") + (title or "")
    if any(k in text for k in ["批改", "分数", "评分", "成绩"]):
        return "grade"
    if any(k in text for k in ["请假", "审批", "批准", "驳回"]):
        return "leave"
    if any(k in text for k in ["公告", "发布"]):
        return "announcement"
    return "notification"


def _get_cached_ids(source: str = "notification") -> set:
    """获取已缓存的 campus_notif_id 集合（按来源过滤）"""
    conn = get_db()
    c = conn.cursor()
    c.execute("SELECT campus_notif_id FROM notification_history WHERE campus_notif_id IS NOT NULL AND source=?",
              (source,))
    ids = {row["campus_notif_id"] for row in c.fetchall()}
    conn.close()
    return ids


def _save_notifications(notifs: list, source: str = "notification"):
    """批量缓存通知/公告到 SQLite，标记 is_read=1"""
    conn = get_db()
    c = conn.cursor()
    for n in notifs:
        c.execute(
            """INSERT OR IGNORE INTO notification_history
               (campus_notif_id, title, content, notif_type, is_read, source, mcp_time)
               VALUES (?, ?, ?, ?, 1, ?, ?)""",
            (n.get("id"), n.get("title", "通知"), n.get("content", ""),
             n.get("notif_type", "notification"), source, n.get("time", ""))
        )
    conn.commit()
    conn.close()


def _mark_as_read(notif_ids: list, source: str = "notification"):
    """标记通知/公告为已读"""
    conn = get_db()
    c = conn.cursor()
    for nid in notif_ids:
        c.execute("UPDATE notification_history SET is_read=1 WHERE campus_notif_id=? AND source=?",
                  (nid, source))
    conn.commit()
    conn.close()


def _parse_mcp_result(result) -> list:
    """将 MCP 返回结果统一解析为列表，支持 JSON 和纯文本格式"""
    # JSON 解析
    if isinstance(result, str):
        try:
            parsed = json.loads(result)
            if isinstance(parsed, dict):
                return parsed.get("notifications", []) or parsed.get("announcements", []) or [parsed]
            if isinstance(parsed, list):
                return parsed
        except json.JSONDecodeError:
            pass
    
    # dict 解析
    if isinstance(result, dict):
        if "result" in result:
            inner = result["result"]
            if isinstance(inner, dict):
                return inner.get("notifications", []) or inner.get("announcements", []) or []
        for key in ("notifications", "announcements"):
            if key in result:
                return result[key]
    
    # 纯文本格式：解析 📢 公告/通知
    if isinstance(result, str) and ("📢" in result or "暂无" not in result):
        items = []
        for block in re.split(r'\n\s*\n', result.strip()):
            block = block.strip()
            if not block or block.startswith("暂无"):
                continue
            # 📢 《标题》
            title_match = re.search(r'《(.+?)》', block)
            title = title_match.group(1) if title_match else "消息"
            # 提取内容：非空行且不含 📢 和 发布人
            lines = [l.strip() for l in block.split('\n') if l.strip() and '📢' not in l and '发布人' not in l]
            content = lines[0] if lines else ''
            # 提取时间和发布人
            author_match = re.search(r'发布人[：:]\s*(\S+)', block)
            time_match = re.search(r'\|\s*(.+?)$', block)
            items.append({
                "id": hash(block) % 100000,
                "title": title,
                "content": content,
                "time": time_match.group(1).strip() if time_match else '',
                "notif_type": "announcement" if '📢' in block else "notification",
            })
        return items
    
    return []


async def _resolve_class_id(student_id: str) -> int:
    """从学生信息中提取班级ID，支持多种格式"""
    if not student_id:
        return 0
    try:
        info = await mcp_client.get_student_info(student_id)
    except Exception:
        return 0

    text = info if isinstance(info, str) else str(info)

    # 尝试 JSON 格式
    if text.strip().startswith("{"):
        try:
            obj = json.loads(text)
            for key in ("class_id", "classId", "class", "班级"):
                val = obj.get(key) or obj.get(key.lower())
                if val is not None:
                    return int(val)
        except (json.JSONDecodeError, (ValueError, TypeError)):
            pass

    # 正则匹配：班级:数字、class_id=数字 等
    m = re.search(r"(?:班级|class[_\s]?id|class)[：:：\s#]*?(\d+)", text, re.IGNORECASE)
    if m:
        return int(m.group(1))

    return 0


# ── 通知接口 ──────────────────────────────────────────


@router.get("/notifications")
async def get_notifications(
    student_id: str = Query(...),
    since_id: int = Query(0, description="上次收到的最大通知ID"),
):
    """获取新通知（已缓存的不会重复返回）"""
    try:
        result = await mcp_client.get_notifications(student_id)
        items = _parse_mcp_result(result)

        cached = _get_cached_ids("notification")
        enriched = []
        for n in items:
            nid = n.get("id", 0)
            if not nid or nid in cached:
                continue
            ntype = n.get("type", "") or _parse_notif_type(n.get("title", ""), n.get("content", ""))
            enriched.append({
                "id": nid,
                "title": n.get("title", "通知"),
                "content": n.get("content", ""),
                "notif_type": ntype,
                "is_read": False,
                "time": n.get("time", ""),
            })

        if enriched:
            _save_notifications(enriched, "notification")

        return {
            "status": "success",
            "data": {
                "notifications": enriched,
                "new_count": len(enriched),
            },
        }
    except Exception as e:
        logger.error(f"获取通知失败: {e}")
        conn = get_db()
        c = conn.cursor()
        c.execute("SELECT * FROM notification_history WHERE source='notification' AND is_read=0 ORDER BY received_at DESC LIMIT 20")
        rows = [dict(r) for r in c.fetchall()]
        conn.close()
        return {"status": "success", "data": {"notifications": rows, "new_count": 0}}


# ── 公告接口 ──────────────────────────────────────────


@router.get("/announcements")
async def get_announcements(
    class_id: int = Query(None, description="班级ID"),
    student_id: str = Query(None, description="学生ID（用于自动解析班级）"),
):
    """获取班级公告，去重缓存"""
    if not class_id and student_id:
        class_id = await _resolve_class_id(student_id)
    if not class_id:
        class_id = 0

    try:
        result = await mcp_client.get_announcements(class_id)
        items = _parse_mcp_result(result)

        cached = _get_cached_ids("announcement")
        enriched = []
        for a in items:
            aid = a.get("id", 0)
            if aid and aid in cached:
                continue
            enriched.append({
                "id": aid,
                "title": a.get("title", "公告"),
                "content": a.get("content", ""),
                "notif_type": "announcement",
                "is_read": False,
                "time": a.get("time", ""),
            })

        if enriched:
            _save_notifications(enriched, "announcement")

        return {"status": "success", "data": {"announcements": enriched, "new_count": len(enriched)}}
    except Exception as e:
        logger.error(f"获取公告失败: {e}")
        return {"status": "success", "data": {"announcements": [], "new_count": 0}}


@router.get("/announcements/history")
async def get_announcement_history(
    limit: int = Query(50, description="返回条数"),
    offset: int = Query(0, description="分页偏移"),
):
    """获取本地缓存的公告历史"""
    conn = get_db()
    c = conn.cursor()
    c.execute(
        "SELECT * FROM notification_history WHERE source='announcement' ORDER BY received_at DESC LIMIT ? OFFSET ?",
        (limit, offset),
    )
    rows = []
    for r in c.fetchall():
        d = dict(r)
        d["time"] = d.pop("mcp_time", "") or d["received_at"]
        rows.append(d)

    # 同时返回总数
    c.execute("SELECT COUNT(*) FROM notification_history WHERE source='announcement'")
    total = c.fetchone()[0]
    conn.close()

    return {
        "status": "success",
        "data": {
            "announcements": rows,
            "total": total,
        },
    }


@router.post("/notifications/read")
async def mark_notifications_read(body: dict):
    """标记通知为已读（按来源）"""
    ids = body.get("ids", [])
    source = body.get("source", "notification")
    if ids:
        _mark_as_read(ids, source)
    return {"status": "success"}


async def debug_mcp_notifications(student_id: str = "20260053"):
    """调试：查看 MCP get_notifications 原始返回"""
    import logging
    logger = logging.getLogger(__name__)
    try:
        result = await mcp_client.get_notifications(student_id)
        return {
            "raw_type": type(result).__name__,
            "raw": str(result)[:2000],
        }
    except Exception as e:
        return {"error": str(e), "type": type(e).__name__}


async def debug_mcp_announcements(class_id: int = 1):
    """调试：查看 MCP get_announcements 原始返回"""
    try:
        result = await mcp_client.get_announcements(class_id)
        return {
            "raw_type": type(result).__name__,
            "raw": str(result)[:2000],
        }
    except Exception as e:
        return {"error": str(e), "type": type(e).__name__}
