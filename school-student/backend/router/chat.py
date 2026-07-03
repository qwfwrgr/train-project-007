"""
🎒 聊天接口 — SSE 流式 + Agent 循环（重构版）
P0: 扁平化工具循环 + make_card 加固 + 移除硬编码签到
"""
import json
import re
import logging
from datetime import datetime
from fastapi import APIRouter
from pydantic import BaseModel
from sse_starlette.sse import EventSourceResponse

from llm_client import llm
from mcp_client import mcp_client

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api", tags=["AI聊天"])


class ChatRequest(BaseModel):
    messages: list
    student_id: str = ""


# ─── 14 个 MCP 工具 → Function Calling Schema ───

MCP_TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "get_student_info",
            "description": "获取学生个人信息（姓名、班级、手机号等）",
            "parameters": {
                "type": "object",
                "properties": {
                    "student_id": {"type": "string", "description": "学号"},
                },
                "required": ["student_id"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_schedule",
            "description": "查看某天的课程表（day_of_week=0 表示今天）",
            "parameters": {
                "type": "object",
                "properties": {
                    "student_id": {"type": "string", "description": "学号"},
                    "day_of_week": {"type": "integer", "description": "星期几 (1-7)，0=今天"},
                },
                "required": ["student_id"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_courses",
            "description": "获取学生所有课程列表",
            "parameters": {
                "type": "object",
                "properties": {
                    "student_id": {"type": "string", "description": "学号"},
                },
                "required": ["student_id"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "do_checkin",
            "description": "学生签到（到课时间自动签到，无需签到码）",
            "parameters": {
                "type": "object",
                "properties": {
                    "student_id": {"type": "string", "description": "学号"},
                },
                "required": ["student_id"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_checkin_records",
            "description": "获取签到历史记录",
            "parameters": {
                "type": "object",
                "properties": {
                    "student_id": {"type": "string", "description": "学号"},
                },
                "required": ["student_id"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_checkin_stats",
            "description": "获取出勤统计（签到率、总次数）",
            "parameters": {
                "type": "object",
                "properties": {
                    "student_id": {"type": "string", "description": "学号"},
                },
                "required": ["student_id"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_pending_homeworks",
            "description": "获取待交作业列表",
            "parameters": {
                "type": "object",
                "properties": {
                    "student_id": {"type": "string", "description": "学号"},
                },
                "required": ["student_id"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_all_homeworks",
            "description": "获取所有作业列表",
            "parameters": {
                "type": "object",
                "properties": {
                    "student_id": {"type": "string", "description": "学号"},
                },
                "required": ["student_id"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_homework_detail",
            "description": "获取某个作业的详细信息和提交要求",
            "parameters": {
                "type": "object",
                "properties": {
                    "homework_id": {"type": "integer", "description": "作业ID"},
                    "student_id": {"type": "string", "description": "学号"},
                },
                "required": ["homework_id", "student_id"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "submit_homework",
            "description": "提交作业（先让学生确认内容再提交），支持文字和附件",
            "parameters": {
                "type": "object",
                "properties": {
                    "student_id": {"type": "string", "description": "学号"},
                    "homework_id": {"type": "integer", "description": "作业ID"},
                    "content": {"type": "string", "description": "提交的文字内容"},
                    "file_path": {"type": "string", "description": "附件的文件URL（先调用upload_file上传获取）"},
                },
                "required": ["student_id", "homework_id"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_homework_grades",
            "description": "获取已批改的作业成绩",
            "parameters": {
                "type": "object",
                "properties": {
                    "student_id": {"type": "string", "description": "学号"},
                },
                "required": ["student_id"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "apply_leave",
            "description": "提交请假申请",
            "parameters": {
                "type": "object",
                "properties": {
                    "student_id": {"type": "string", "description": "学号"},
                    "course_id": {"type": "integer", "description": "课程ID"},
                    "reason": {"type": "string", "description": "请假原因"},
                },
                "required": ["student_id", "course_id", "reason"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_notifications",
            "description": "获取通知列表",
            "parameters": {
                "type": "object",
                "properties": {
                    "student_id": {"type": "string", "description": "学号"},
                },
                "required": ["student_id"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_announcements",
            "description": "获取班级公告",
            "parameters": {
                "type": "object",
                "properties": {
                    "class_id": {"type": "integer", "description": "班级ID"},
                },
                "required": ["class_id"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "upload_file",
            "description": "上传文件（图片/PDF/文档），返回文件URL，用于作业附件提交",
            "parameters": {
                "type": "object",
                "properties": {
                    "file_data": {"type": "string", "description": "文件的Base64编码内容"},
                    "filename": {"type": "string", "description": "文件名（如 作业.pdf）"},
                    "upload_type": {"type": "string", "description": "上传类型：homework/avatars/attachments"},
                },
                "required": ["file_data", "filename"],
            },
        },
    },
]

# ─── MCP 工具名 → 实际调用方法映射 ───

MCP_TOOL_MAP = {
    "get_student_info": lambda kwargs: mcp_client.get_student_info(kwargs.get("student_id", "")),
    "get_schedule": lambda kwargs: mcp_client.get_schedule(kwargs.get("student_id", ""), kwargs.get("day_of_week", 0)),
    "get_courses": lambda kwargs: mcp_client.get_courses(kwargs.get("student_id", "")),
    "do_checkin": lambda kwargs: mcp_client.do_checkin(kwargs.get("student_id", "")),
    "get_checkin_records": lambda kwargs: mcp_client.get_checkin_records(kwargs.get("student_id", ""), kwargs.get("days", 7)),
    "get_checkin_stats": lambda kwargs: mcp_client.get_checkin_stats(kwargs.get("student_id", ""), kwargs.get("days", 30)),
    "get_pending_homeworks": lambda kwargs: mcp_client.get_pending_homeworks(kwargs.get("student_id", "")),
    "get_all_homeworks": lambda kwargs: mcp_client.get_all_homeworks(kwargs.get("student_id", "")),
    "get_homework_detail": lambda kwargs: mcp_client.get_homework_detail(kwargs.get("homework_id", 0), kwargs.get("student_id", "")),
    "submit_homework": lambda kwargs: mcp_client.submit_homework(kwargs.get("student_id", ""), kwargs.get("homework_id", 0), kwargs.get("content", ""), kwargs.get("file_path", "")),
    "get_homework_grades": lambda kwargs: mcp_client.get_homework_grades(kwargs.get("student_id", "")),
    "apply_leave": lambda kwargs: mcp_client.apply_leave(kwargs.get("student_id", ""), kwargs.get("course_id", 0), kwargs.get("reason", "")),
    "get_notifications": lambda kwargs: mcp_client.get_notifications(kwargs.get("student_id", "")),
    "get_announcements": lambda kwargs: mcp_client.get_announcements(kwargs.get("class_id", 0)),
    "upload_file": lambda kwargs: mcp_client.upload_file(
        kwargs.get("file_data", ""),
        kwargs.get("filename", ""),
        kwargs.get("upload_type", "homework"),
    ),
}


# ─── 卡片生成：MCP 工具结果 → 结构化卡片 ───

CARD_CONFIG = {
    "get_student_info": ("info", "👤"),
    "get_schedule": ("schedule", "📅"),
    "get_courses": ("list", "📚"),
    "do_checkin": ("checkin_result", "📍"),
    "get_checkin_records": ("checkin_record", "📋"),
    "get_checkin_stats": ("list", "📊"),
    "get_pending_homeworks": ("homework_list", "📝"),
    "get_all_homeworks": ("homework_list", "📝"),
    "get_homework_detail": ("homework", "📄"),
    "get_homework_grades": ("grade", "📊"),
    "apply_leave": ("leave", "📋"),
    "get_notifications": ("notif", "🔔"),
    "get_announcements": ("notif", "📢"),
    "submit_homework": ("confirm", "✅"),
    "upload_file": ("confirm", "📎"),
}

FIELD_PATTERNS = {
    "info": [
        (r"(姓名|名字|name)[：:]\s*(\S+)", "姓名"),
        (r"(学号|student[\s_]?id)[：:]\s*(\S+)", "学号"),
        (r"(班级|class)[：:]\s*(\S+)", "班级"),
        (r"(手机|phone)[：:]\s*(\S+)", "手机号"),
    ],
    "schedule": [
        (r"(课程|课名|cours|name)[：:]\s*(\S+)", "课程"),
        (r"(时间|time)[：:]\s*(\S+)", "时间"),
        (r"(地点|location|room)[：:]\s*(\S+)", "地点"),
        (r"(教师|老师|teacher)[：:]\s*(\S+)", "教师"),
    ],
}


def _extract_fields(text: str, card_type: str) -> list[dict]:
    patterns = FIELD_PATTERNS.get(card_type, [])
    rows = []
    seen = set()
    for pattern, label in patterns:
        for m in re.finditer(pattern, text, re.IGNORECASE):
            val = m.group(2).strip()
            if val and val not in seen:
                seen.add(val)
                rows.append({"label": label, "value": val})
    return rows


def make_card(tool_name: str, result_text: str) -> dict | None:
    """将 MCP 工具返回的文本转为结构化卡片（正则加固版）"""
    result_text = result_text or ""
    card_info = CARD_CONFIG.get(tool_name)
    if not card_info:
        return None
    card_type, icon = card_info

    lines = [l.strip() for l in result_text.split("\n") if l.strip()]
    if not lines:
        return None

    # 标题
    title = lines[0].replace("✅", "").replace("❌", "").strip()
    title = f"{icon} {title}" if not title.startswith(icon) else title

    # 按类型提取字段
    rows = _extract_fields(result_text, card_type)

    # 兜底：冒号分割
    if not rows:
        for line in lines[1:]:
            m = re.match(r"^\s*(.+?)[：:]\s*(.+)$", line)
            if m:
                rows.append({"label": m.group(1).strip(), "value": m.group(2).strip()})
            else:
                rows.append({"label": "", "value": line})

    if not rows:
        rows = [{"label": "结果", "value": lines[0] if lines else result_text}]

    return {"title": title, "type": card_type, "rows": rows}


# ─── 工具执行（含重试） ───

_MAX_RETRIES = 2
_MAX_ITERATIONS = 10          # Agent 循环最大轮次，防止死循环
_HIGH_RISK_TOOLS = {"submit_homework", "apply_leave"}  # 需要用户确认的高风险操作
_CONFIRM_KEYWORDS = {"确认", "确定", "是的", "好的", "可以", "嗯", "对", "yes", "ok"}


async def execute_tool(tool_name: str, tool_args: dict) -> tuple[str, dict | None]:
    last_error = None
    for attempt in range(1, _MAX_RETRIES + 1):
        try:
            handler = MCP_TOOL_MAP.get(tool_name)
            if handler:
                result_str = await handler(tool_args)
            else:
                result_str = f"未知工具: {tool_name}"
            card = make_card(tool_name, result_str)
            return result_str, card
        except Exception as e:
            last_error = str(e)
            logger.warning(f"工具 {tool_name} 第{attempt}次调用失败: {last_error}")
            if "未连接" in str(last_error) or "MCP" in str(last_error):
                try:
                    await mcp_client.connect()
                    logger.info("工具重试前已自动重连 MCP")
                except Exception:
                    pass
            continue
    return f"工具调用失败: {last_error}", None


# ─── 高风险工具确认 ───

def _needs_confirmation(tool_name: str, tool_args: dict, messages: list) -> bool:
    """检查高风险工具是否需要用户确认（最后一条用户消息有确认词则放行）"""
    if tool_name not in _HIGH_RISK_TOOLS:
        return False
    # 从后往前找最后一条用户消息
    for msg in reversed(messages):
        if msg.get("role") == "user":
            content_text = msg.get("content", "").strip().lower()
            for kw in _CONFIRM_KEYWORDS:
                if kw in content_text:
                    return False  # 用户已确认，直接执行
            return True  # 用户未确认，需要拦截
    return True  # 没有用户消息，默认需要确认


def _make_confirm_card(tool_name: str, tool_args: dict) -> dict:
    """生成高风险操作的确认卡片"""
    tool_labels = {
        "submit_homework": "📝 提交作业",
        "apply_leave": "📋 请假申请",
    }
    rows = []
    for k, v in tool_args.items():
        label_map = {
            "homework_id": "作业ID", "content": "提交内容",
            "course_id": "课程ID", "reason": "请假原因",
            "student_id": "学号", "file_path": "附件",
        }
        rows.append({"label": label_map.get(k, k), "value": str(v)[:100]})
    return {
        "title": tool_labels.get(tool_name, f"⚠️ {tool_name}"),
        "type": "confirm",
        "rows": rows,
    }

# ─── System Prompt ───

def build_system_prompt(student_id: str) -> str:
    now = datetime.now().strftime("%Y-%m-%d %H:%M")
    return f"""你是校园AI学生助手，运行在学生端。

## 当前学生
学号：{student_id}

## 你可以做这些事
- 📍 签到 — 到课时间自动签到（直接调 do_checkin，无需签到码）
- 📅 课表 — 查看今日或某天的课程
- 📝 作业 — 查作业、交作业
- 📊 成绩 — 查看作业批改分数
- 📋 请假 — 提交请假申请
- 🔔 通知/公告 — 查看最新通知和公告；如果有未读，主动提醒学生
- 👤 我的信息 — 查看个人信息和班级

## 你的工作方式
1. 学生说一句话，你判断需要做什么，直接调对应的工具
2. 需要参数时先问学生（比如请假原因、课程ID）
3. 一次只调用一个工具，等结果出来再决定下一步
4. 用 emoji 让回复更友好
5. 如果学生说"不知道做什么"，主动提示可用功能

## 重要规则
- 不要替学生做决定，重要操作（交作业/请假）要让用户确认
- 如果 MCP 工具返回错误，友好地告诉学生

当前时间：{now}"""


# ─── SSE 聊天接口 ───

@router.post("/chat")
async def chat(body: ChatRequest):
    """SSE 流式聊天接口 — 扁平化 Agent 循环"""
    messages = body.messages
    student_id = body.student_id
    system_prompt = build_system_prompt(student_id)
    full_messages = [{"role": "system", "content": system_prompt}] + messages

    async def generate():
        collected_content = ""
        collected_reasoning = ""
        tool_calls_buffer = []

        iteration = 0
        _pending_confirm = False
        while iteration < _MAX_ITERATIONS:
            iteration += 1
            try:
                stream = await llm.chat_stream(full_messages, tools=MCP_TOOLS)
            except Exception as e:
                yield {"event": "error", "data": json.dumps({"code": "LLM_ERROR", "message": f"LLM 调用失败: {str(e)}"})}
                return

            finish_reason = None
            async for chunk in stream:
                delta = chunk.choices[0].delta if chunk.choices else None
                if delta is None:
                    continue

                if delta.content:
                    collected_content += delta.content
                    yield {"event": "message", "data": json.dumps({"content": delta.content})}

                rc = ""
                if hasattr(delta, "model_extra") and delta.model_extra:
                    rc = delta.model_extra.get("reasoning_content", "") or ""
                if not rc:
                    rc = getattr(delta, "reasoning_content", "") or ""
                if rc:
                    collected_reasoning += rc

                if delta.tool_calls:
                    for tc in delta.tool_calls:
                        if tc.function:
                            existing = None
                            for bt in tool_calls_buffer:
                                if bt.get("index") == tc.index:
                                    existing = bt
                                    break
                            if existing:
                                existing["function"]["arguments"] += tc.function.arguments or ""
                            else:
                                tool_calls_buffer.append({
                                    "index": tc.index,
                                    "id": tc.id or "",
                                    "function": {
                                        "name": tc.function.name or "",
                                        "arguments": tc.function.arguments or "",
                                    },
                                })

                if chunk.choices:
                    finish_reason = chunk.choices[0].finish_reason

            # 处理工具调用
            if tool_calls_buffer:
                if collected_content or collected_reasoning:
                    assistant_msg = {"role": "assistant", "content": collected_content or None}
                    if collected_reasoning:
                        assistant_msg["reasoning_content"] = collected_reasoning
                    full_messages.append(assistant_msg)
                    collected_content = ""
                    collected_reasoning = ""

                while tool_calls_buffer:
                    tc = tool_calls_buffer.pop(0)
                    tool_name = tc["function"]["name"]
                    try:
                        tool_args = json.loads(tc["function"]["arguments"])
                    except json.JSONDecodeError:
                        tool_args = {}

                    yield {"event": "tool_call", "data": json.dumps({
                        "name": tool_name, "args": tool_args, "status": "executing",
                    })}

                    # P0-2: 高风险工具确认拦截
                    if _needs_confirmation(tool_name, tool_args, full_messages):
                        confirm_card = _make_confirm_card(tool_name, tool_args)
                        yield {"event": "card", "data": json.dumps(confirm_card)}
                        yield {"event": "message", "data": json.dumps({
                            "content": f"⚠️ 请确认是否执行: {tool_name}\n回复「确认」继续，回复其他内容取消"
                        })}
                        # 添加 tool_call 到上下文，让 LLM 知道参数
                        full_messages.append({
                            "role": "assistant",
                            "content": None,
                            "tool_calls": [{
                                "id": tc["id"],
                                "type": "function",
                                "function": {"name": tool_name, "arguments": tc["function"]["arguments"]},
                            }],
                        })
                        full_messages.append({
                            "role": "tool",
                            "tool_call_id": tc["id"],
                            "content": f"该操作需要用户确认后才能执行。用户回复确认后再次调用此工具。",
                        })
                        _pending_confirm = True
                        break  # 跳出内层循环，等待用户确认

                    result_str, card_data = await execute_tool(tool_name, tool_args)

                    if card_data:
                        yield {"event": "card", "data": json.dumps(card_data)}
                    yield {"event": "tool_result", "data": json.dumps({
                        "name": tool_name, "result": result_str,
                    })}
                    yield {"event": "tool_call", "data": json.dumps({
                        "name": tool_name, "status": "success",
                    })}

                    full_messages.append({
                        "role": "assistant",
                        "content": None,
                        "tool_calls": [{
                            "id": tc["id"],
                            "type": "function",
                            "function": {"name": tool_name, "arguments": tc["function"]["arguments"]},
                        }],
                    })
                    full_messages.append({
                        "role": "tool",
                        "tool_call_id": tc["id"],
                        "content": result_str,
                    })

                tool_calls_buffer = []
                if _pending_confirm:
                    _pending_confirm = False
                    continue  # 回 LLM 等待用户确认
                continue  # 继续下一轮 LLM 调用

            # 无工具调用，结束
            yield {"event": "done", "data": json.dumps({})}
            return

        # 超过最大迭代次数
        yield {"event": "error", "data": json.dumps({
            "code": "MAX_ITERATIONS",
            "message": "对话轮次过多，请换个问法或重新提问"
        })}
        yield {"event": "done", "data": json.dumps({})}

    return EventSourceResponse(generate())
