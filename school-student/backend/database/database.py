"""
学生端本地 SQLite 数据库
"""
import sqlite3
from pathlib import Path

DB_DIR = Path(__file__).parent.parent / "data"
DB_PATH = DB_DIR / "student.db"


def get_db() -> sqlite3.Connection:
    """获取数据库连接"""
    DB_DIR.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(DB_PATH))
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA foreign_keys=ON")
    return conn


def init_db():
    """初始化数据库表结构"""
    conn = get_db()
    cursor = conn.cursor()
    cursor.executescript("""
        CREATE TABLE IF NOT EXISTS operation_logs (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            action_type TEXT    NOT NULL,
            content     TEXT    NOT NULL,
            result      TEXT,
            created_at  DATETIME DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS schedule_cache (
            course_id    INTEGER PRIMARY KEY,
            name         TEXT NOT NULL,
            teacher      TEXT,
            location     TEXT,
            day_of_week  INTEGER,
            start_time   TEXT,
            end_time     TEXT,
            cached_at    DATETIME DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS notification_reads (
            notification_id INTEGER PRIMARY KEY,
            read_at         DATETIME DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS memos (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            title        TEXT,
            content      TEXT,
            is_important BOOLEAN DEFAULT 0,
            created_at   DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at   DATETIME DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS favorite_courses (
            course_id   INTEGER PRIMARY KEY,
            added_at    DATETIME DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS notification_history (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            campus_notif_id INTEGER,
            title           TEXT,
            content         TEXT,
            notif_type      TEXT,
            is_read         BOOLEAN DEFAULT 0,
            source          TEXT DEFAULT 'notification',
            mcp_time        TEXT DEFAULT '',
            received_at     DATETIME DEFAULT CURRENT_TIMESTAMP
        );
        CREATE UNIQUE INDEX IF NOT EXISTS idx_notif_campus_source ON notification_history(campus_notif_id, source);
    """)
    conn.commit()
    conn.close()
