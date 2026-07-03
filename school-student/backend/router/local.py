"""
本地功能路由：备忘、收藏、操作日志、通知历史
"""
from fastapi import APIRouter, HTTPException
from datetime import datetime
from database.database import get_db
from database.models import OperationLogCreate, MemoCreate, MemoUpdate, NotifHistoryCreate

router = APIRouter(prefix="/api/local", tags=["本地功能"])


# ─── 操作记录 ───

@router.get("/logs")
def get_operation_logs(action_type: str = None, limit: int = 50, offset: int = 0):
    conn = get_db()
    cursor = conn.cursor()
    if action_type:
        cursor.execute(
            "SELECT * FROM operation_logs WHERE action_type=? ORDER BY id DESC LIMIT ? OFFSET ?",
            (action_type, limit, offset)
        )
    else:
        cursor.execute(
            "SELECT * FROM operation_logs ORDER BY id DESC LIMIT ? OFFSET ?",
            (limit, offset)
        )
    rows = [dict(r) for r in cursor.fetchall()]
    conn.close()
    return {"logs": rows}


@router.post("/logs")
def create_operation_log(data: OperationLogCreate):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute(
        "INSERT INTO operation_logs (action_type, content, result) VALUES (?, ?, ?)",
        (data.action_type, data.content, data.result)
    )
    conn.commit()
    log_id = cursor.lastrowid
    conn.close()
    return {"id": log_id, "message": "操作记录已保存"}


# ─── 备忘 ───

@router.get("/memos")
def get_memos():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM memos ORDER BY is_important DESC, updated_at DESC")
    rows = [dict(r) for r in cursor.fetchall()]
    conn.close()
    return {"memos": rows}


@router.post("/memos")
def create_memo(data: MemoCreate):
    conn = get_db()
    cursor = conn.cursor()
    now = datetime.now().isoformat()
    cursor.execute(
        "INSERT INTO memos (title, content, is_important, created_at, updated_at) VALUES (?, ?, ?, ?, ?)",
        (data.title, data.content, int(data.is_important), now, now)
    )
    conn.commit()
    memo_id = cursor.lastrowid
    conn.close()
    return {"id": memo_id, "message": "备忘已创建"}


@router.put("/memos/{memo_id}")
def update_memo(memo_id: int, data: MemoUpdate):
    conn = get_db()
    cursor = conn.cursor()
    fields = []
    values = []
    if data.title is not None:
        fields.append("title=?")
        values.append(data.title)
    if data.content is not None:
        fields.append("content=?")
        values.append(data.content)
    if data.is_important is not None:
        fields.append("is_important=?")
        values.append(int(data.is_important))
    if fields:
        fields.append("updated_at=?")
        values.append(datetime.now().isoformat())
        values.append(memo_id)
        cursor.execute(f"UPDATE memos SET {', '.join(fields)} WHERE id=?", values)
        conn.commit()
        conn.close()
        return {"message": "备忘已更新"}
    conn.close()
    return {"message": "无变更"}


@router.delete("/memos/{memo_id}")
def delete_memo(memo_id: int):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM memos WHERE id=?", (memo_id,))
    conn.commit()
    conn.close()
    return {"message": "备忘已删除"}


# ─── 收藏课程 ───

@router.get("/favorites")
def get_favorites():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM favorite_courses ORDER BY added_at DESC")
    rows = [dict(r) for r in cursor.fetchall()]
    conn.close()
    return {"favorites": rows}


@router.post("/favorites/{course_id}")
def add_favorite(course_id: int):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("INSERT OR IGNORE INTO favorite_courses (course_id) VALUES (?)", (course_id,))
    conn.commit()
    conn.close()
    return {"message": "已收藏"}


@router.delete("/favorites/{course_id}")
def remove_favorite(course_id: int):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM favorite_courses WHERE course_id=?", (course_id,))
    conn.commit()
    conn.close()
    return {"message": "已取消收藏"}


# ─── 通知历史 ───

@router.get("/notifications")
def get_local_notifications(notif_type: str = None, limit: int = 50):
    conn = get_db()
    cursor = conn.cursor()
    if notif_type:
        cursor.execute(
            "SELECT * FROM notification_history WHERE notif_type=? ORDER BY received_at DESC LIMIT ?",
            (notif_type, limit)
        )
    else:
        cursor.execute(
            "SELECT * FROM notification_history ORDER BY received_at DESC LIMIT ?",
            (limit,)
        )
    rows = [dict(r) for r in cursor.fetchall()]
    conn.close()
    return {"notifications": rows}


@router.post("/notifications")
def save_notification(data: NotifHistoryCreate):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute(
        "INSERT INTO notification_history (campus_notif_id, title, content, notif_type, source) VALUES (?, ?, ?, ?, 'notification')",
        (data.campus_notif_id, data.title, data.content, data.notif_type)
    )
    conn.commit()
    nid = cursor.lastrowid
    conn.close()
    return {"id": nid, "message": "通知已保存"}


@router.put("/notifications/{notif_id}/read")
def mark_notification_read(notif_id: int):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("UPDATE notification_history SET is_read=1 WHERE id=?", (notif_id,))
    conn.commit()
    conn.close()
    return {"message": "已标记已读"}
