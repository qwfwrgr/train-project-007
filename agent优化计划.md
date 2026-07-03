# Agent 优化计划

## 当前架构

```
前端 AIAssistant.tsx               后端 chat.py                         MCP Server
──────────────────────             ──────────────────────               ──────────
用户输入 -> POST /api/chat          SSE 流式 Agent 循环                校园端 MCP
  SSE reader <- message/card/done     LLM(DeepSeek V4) -> 工具选择
                                     -> execute_tool() -> mcp_client
                                     -> make_card() -> 卡片渲染
                                     -> 结果回喂 LLM -> 最终回复
```

## 当前状态评估

### 已实现
- SSE 流式聊天 (方案A Agent 循环，后端驱动)
- 14 个 MCP 工具 (Function Calling 全接入)
- 卡片渲染 (工具结果 -> 结构化卡片)
- 快捷签到 ("签到"指令直接调 MCP，绕过 LLM)
- DeepSeek reasoning (支持 reasoning_content 流式)
- Toast 通知/公告轮询 (右上角提示)

---

## 优化项

### P0 - 核心体验问题

#### 1. 工具调用嵌套循环冗余
**现状**：tool_calls_buffer 循环内每次执行完工具，重新调 LLM 时又开了一个嵌套 async for 消费。代码嵌套 3 层，第二轮 tool_calls 处理逻辑和第一轮完全重复。

**优化**：重构为单层 while 循环 + 扁平化 async for，消除重复。

**涉及文件**：backend/router/chat.py (核心重写)

---

#### 2. make_card 纯文本解析脆弱
**现状**：MCP 返回纯文本，make_card 用 split + 中文冒号分割，格式一变卡片就崩。

**优化**：改为正则 + 多格式兜底 + 字段白名单校验。

**涉及文件**：backend/router/chat.py

---

#### 3. "签到"快捷指令硬编码
**现状**：if "签到" in last_user_msg 直接调 do_checkin，变体说"帮我签到"、"签到了吗"会遗漏。

**优化**：去掉硬编码，全部走 LLM Function Calling。DeepSeek 已能准确识别签到意图。

**涉及文件**：backend/router/chat.py

---

### P1 - 功能完善

#### 4. 缺少文件上传工具 (MCP #14)
**现状**：MCP upload_file 未注册到 Agent 工具列表，聊天中无法引导上传文件。

**优化**：注册 upload_file 工具 + 前端文件选择 UI。

**涉及文件**：backend/router/chat.py + frontend/src/pages/AIAssistant.tsx

---

#### 5. Agent 无通知/公告主动感知
**现状**：Agent 有 get_notifications / get_announcements 工具但不会主动提示。

**优化**：system prompt 加"有未读时主动提醒学生"规则。

**涉及文件**：backend/router/chat.py (system prompt)

---

#### 6. MCP 断连无重试
**现状**：MCP 断开后抛异常显示"工具调用失败"，不会重试或自动重连。

**优化**：execute_tool 内加 1-2 次重试 + 断连时自动触发 /api/mcp/reconnect。

**涉及文件**：backend/router/chat.py

---

### P2 - 代码质量

#### 7. SSE 事件类型冗余
**现状**：tool_call 事件发 2 次 (executing + success)，card/tool_result 各自独立，前端 switch-case 分散。

**优化**：统一事件格式 {type, status, data}，前端集中处理。

**涉及文件**：backend/router/chat.py + frontend/src/pages/AIAssistant.tsx

---

#### 8. AIAssistant SSE 消费逻辑
**现状**：buffer += decoded + split + for 手动拼包，容易边界 bug。

**优化**：用 ReadableStream parseJSON 或 EventSource 原生解析。

**涉及文件**：frontend/src/pages/AIAssistant.tsx

---

### P3 - 长远规划

#### 9. 多轮记忆持久化
**现状**：每次请求传全部历史 messages，刷新就丢。

**优化**：历史消息存 SQLite，按 session_id 加载。

---

#### 10. 多工具并行调用
**现状**：一次只能调一个工具。

**优化**：LLM 可能一次返回多个 tool_calls，并行执行再合并。

---

## 优先级建议

| 优先级 | 项目 | 工作量 | 影响 |
|:------|:----|:------|:----|
| P0 | 1. 工具调用循环重构 | 1天 | 核心可维护性 |
| P0 | 2. make_card 解析加固 | 0.5天 | 卡片稳定性 |
| P0 | 3. 签到快捷指令优化 | 0.5天 | 意图识别准确性 |
| P1 | 4. 文件上传工具 | 1天 | 作业提交闭环 |
| P1 | 5. 通知主动感知 | 0.5天 | 用户体验 |
| P1 | 6. MCP 断连重试 | 0.5天 | 系统稳定性 |
| P2 | 7-8. 代码整洁 | 1天 | 可维护性 |
