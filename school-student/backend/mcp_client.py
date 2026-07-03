"""
MCP 客户端 — SSE 协议（后台读取 + 分离握手）
"""
import json, logging, asyncio
from typing import Optional
from urllib.parse import urlparse, parse_qs
import httpx

logger = logging.getLogger(__name__)
import urllib3
urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)


class CampusMCPClient:
    def __init__(self, server_url: str = "https://42210073.r9.cpolar.cn"):
        self.server_url = server_url.rstrip("/")
        self._session_id: Optional[str] = None
        self._msg_url: Optional[str] = None
        self._http: Optional[httpx.AsyncClient] = None
        self._connected = False
        self._ready = asyncio.Event()
        self._response_futures: dict[int, asyncio.Future] = {}
        self._sse_task: Optional[asyncio.Task] = None
        self._req_counter = 0

        self.current_student_id: Optional[str] = None
        self.current_token: Optional[str] = None
        self.current_name: Optional[str] = None

    async def _next_id(self) -> int:
        self._req_counter += 1
        return self._req_counter

    async def _sse_reader(self):
        """后台 SSE 事件读取，永不阻塞（独立任务）"""
        retries = 0
        while self._connected and retries < 5:
            try:
                async with self._http.stream("GET", f"{self.server_url}/sse") as resp:
                    retries = 0
                    async for line in resp.aiter_lines():
                        if not self._connected:
                            return
                        if line.startswith("data: /messages/"):
                            msg_path = line[6:]
                            parsed = urlparse(msg_path)
                            params = parse_qs(parsed.query)
                            sid = params.get("session_id", [None])[0]
                            if sid and not self._msg_url:
                                self._session_id = sid
                                self._msg_url = f"{self.server_url}{msg_path}"
                                self._ready.set()
                        elif line.startswith("data: {"):
                            try:
                                data = json.loads(line[6:])
                                if isinstance(data, dict):
                                    req_id = data.get("id")
                                    if req_id and req_id in self._response_futures:
                                        fut = self._response_futures.pop(req_id)
                                        if not fut.done():
                                            if "error" in data:
                                                fut.set_exception(Exception(
                                                    data["error"].get("message", str(data["error"]))
                                                ))
                                            else:
                                                fut.set_result(data.get("result", {}))
                            except json.JSONDecodeError:
                                pass
            except Exception as e:
                logger.warning(f"SSE 重连: {e}")
                retries += 1
                await asyncio.sleep(2)

    async def connect(self) -> bool:
        try:
            self._http = httpx.AsyncClient(verify=False, timeout=httpx.Timeout(30, read=300))
            self._connected = True
            # 启动 SSE 后台读取
            self._sse_task = asyncio.ensure_future(self._sse_reader())
            # 等待 session_id (最长 15s)
            try:
                await asyncio.wait_for(self._ready.wait(), timeout=30)
            except asyncio.TimeoutError:
                logger.error("MCP 连接超时: 未收到 session_id")
                self._connected = False
                return False

            # MCP 初始化握手
            if not await self._do_handshake():
                self._connected = False
                return False

            logger.info(f"MCP 连接成功: {self.server_url}")
            return True
        except Exception as e:
            logger.error(f"MCP 连接失败: {e}")
            self._connected = False
            return False

    async def _do_handshake(self) -> bool:
        """MCP 初始化握手（分离握手，不阻塞 SSE 读取）"""
        # Step 1: initialize
        req_id = await self._next_id()
        fut = asyncio.get_event_loop().create_future()
        self._response_futures[req_id] = fut

        init = {
            "jsonrpc": "2.0", "id": req_id,
            "method": "initialize",
            "params": {
                "protocolVersion": "2024-11-05",
                "capabilities": {},
                "clientInfo": {"name": "campus-student-backend", "version": "1.0.0"}
            }
        }
        await self._http.post(self._msg_url, json=init)

        try:
            await asyncio.wait_for(fut, timeout=30)
        except asyncio.TimeoutError:
            self._response_futures.pop(req_id, None)
            logger.error("initialize 握手超时")
            return False
        except Exception as e:
            logger.warning(f"initialize 握手异常: {e}")

        # Step 2: notifications/initialized (不等待响应)
        notif = {"jsonrpc": "2.0", "method": "notifications/initialized", "params": {}}
        await self._http.post(self._msg_url, json=notif)
        return True

    async def disconnect(self):
        self._connected = False
        if self._sse_task:
            self._sse_task.cancel()
            self._sse_task = None
        if self._http:
            await self._http.aclose()
            self._http = None
        self._session_id = None
        self._msg_url = None
        self._ready.clear()

    async def _call(self, tool_name: str, args: dict) -> str:
        """调用 MCP 工具，返回文本结果"""
        if not self._ready.is_set() or not self._msg_url or not self._http:
            raise RuntimeError("MCP 未连接")

        req_id = await self._next_id()
        payload = {
            "jsonrpc": "2.0", "id": req_id,
            "method": "tools/call",
            "params": {"name": tool_name, "arguments": dict(args)}
        }
        if self.current_student_id and "student_id" not in args:
            payload["params"]["arguments"]["student_id"] = self.current_student_id
        if self.current_token:
            payload["params"]["arguments"]["_token"] = self.current_token

        fut = asyncio.get_event_loop().create_future()
        self._response_futures[req_id] = fut

        try:
            resp = await self._http.post(self._msg_url, json=payload)
            if resp.status_code != 202:
                raise Exception(f"MCP 返回 {resp.status_code}")
            raw = await asyncio.wait_for(fut, timeout=60)
            # 从 CallToolResult 提取文本
            if isinstance(raw, dict):
                content_list = raw.get("content", [])
                if content_list and isinstance(content_list[0], dict):
                    text = content_list[0].get("text", "")
                    if text:
                        return text
            return str(raw)
        except asyncio.TimeoutError:
            self._response_futures.pop(req_id, None)
            raise Exception("MCP 响应超时")
        except Exception:
            self._response_futures.pop(req_id, None)
            raise

    # ─── User session ───
    def set_user(self, student_id: str, token: str, name: str = ""):
        self.current_student_id = student_id
        self.current_token = token
        self.current_name = name

    def clear_user(self):
        self.current_student_id = None
        self.current_token = None
        self.current_name = None

    @property
    def is_authenticated(self) -> bool:
        return self.current_token is not None and self.current_student_id is not None

    @property
    def session_id(self) -> Optional[str]:
        return self._session_id

    # ─── API methods ───
    async def call_login(self, a, b): return await self._call("student_login", {"account": a, "password": b})
    async def call_register(self, phone, password, name, class_id): return await self._call("student_register", {"phone": phone, "password": password, "name": name, "class_id": class_id})
    async def get_class_list(self): return await self._call("get_class_list", {})
    async def get_student_info(self, sid=""): return await self._call("get_student_info", {"student_id": sid})
    async def get_schedule(self, sid="", dow=0): return await self._call("get_schedule", {"student_id": sid, "day_of_week": dow})
    async def get_courses(self, sid=""): return await self._call("get_courses", {"student_id": sid})
    async def do_checkin(self, sid=""): return await self._call("do_checkin", {"student_id": sid})
    async def get_checkin_records(self, sid="", days=7): return await self._call("get_checkin_records", {"student_id": sid, "days": days})
    async def get_checkin_stats(self, sid="", days=30): return await self._call("get_checkin_stats", {"student_id": sid, "days": days})
    async def get_pending_homeworks(self, sid=""): return await self._call("get_pending_homeworks", {"student_id": sid})
    async def get_all_homeworks(self, sid=""): return await self._call("get_all_homeworks", {"student_id": sid})
    async def get_homework_detail(self, hwid, sid=""): return await self._call("get_homework_detail", {"homework_id": hwid, "student_id": sid})
    async def submit_homework(self, sid="", hwid=0, content="", file_path=""): return await self._call("submit_homework", {"student_id": sid, "homework_id": hwid, "content": content, "file_path": file_path})
    async def get_homework_grades(self, sid=""): return await self._call("get_homework_grades", {"student_id": sid})
    async def apply_leave(self, sid="", cid=0, reason=""): return await self._call("apply_leave", {"student_id": sid, "course_id": cid, "reason": reason})
    async def get_notifications(self, sid="", since_id=0): return await self._call("get_notifications", {"student_id": sid})
    async def get_announcements(self, class_id=0): return await self._call("get_announcements", {"class_id": class_id})
    async def upload_file(self, file_data: str, filename: str, upload_type: str = "homework"):
        """上传文件（Base64），返回文件URL"""
        return await self._call("upload_file", {"file_data": file_data, "filename": filename, "upload_type": upload_type})



mcp_client = CampusMCPClient()
