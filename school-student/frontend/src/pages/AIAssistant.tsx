import { useState, useRef, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { getStudentInfo } from '../store/auth'
import CardMessage from '../components/CardMessage'

// ─── SSE 流解析器：消除手动 buffer split 边界 bug ───
class SSELineParser extends TransformStream<string, { event: string; data: string }> {
  private _buffer = ''
  private _currentEvent = ''

  constructor() {
    super({
      transform: (chunk, controller) => {
        this._buffer += chunk
        const lines = this._buffer.split('\n')
        this._buffer = lines.pop() || ''  // 不完整行留 buffer

        for (const line of lines) {
          const trimmed = line.trim()
          if (!trimmed) continue

          if (trimmed.startsWith('event: ')) {
            this._currentEvent = trimmed.slice(7).trim()
          } else if (trimmed.startsWith('data: ')) {
            controller.enqueue({
              event: this._currentEvent,
              data: trimmed.slice(6),
            })
          }
        }
      },
      flush: (controller) => {
        // 处理残余 buffer（极少情况）
        if (this._buffer.trim()) {
          const trimmed = this._buffer.trim()
          if (trimmed.startsWith('data: ')) {
            controller.enqueue({
              event: this._currentEvent,
              data: trimmed.slice(6),
            })
          }
        }
      },
    })
  }
}


interface Message {
  role: 'user' | 'assistant'
  content: string
  card?: any
  time: string
}

interface CardData {
  title: string
  type: string
  rows: { label: string; value: string }[]
}

const QUICK_ACTIONS = [
  // 📍 签到考勤
  { icon: '📍', label: '签到', action: '帮我签到' },
  { icon: '📊', label: '出勤统计', action: '查看出勤统计' },
  { icon: '📋', label: '签到记录', action: '查看签到记录' },
  // 📅 课表课程
  { icon: '📅', label: '今日课表', action: '今天有什么课' },
  { icon: '📚', label: '我的课程', action: '查看我的课程' },
  // 📝 作业
  { icon: '📝', label: '待交作业', action: '查看待交作业' },
  { icon: '📋', label: '全部作业', action: '查看全部作业' },
  { icon: '🏆', label: '作业成绩', action: '查看作业成绩' },
  // 👤 个人
  { icon: '👤', label: '我的信息', action: '查看我的信息' },
  { icon: '📋', label: '请假申请', action: '我要请假' },
  // 🔔 通知
  { icon: '🔔', label: '通知列表', action: '查看最新通知' },
  { icon: '📢', label: '最新公告', action: '查看最新公告' },
]

function buildMsg(parts: string[]): string {
  return parts.join('\n')
}

export default function AIAssistant() {
  const navigate = useNavigate()
  const localInfo = getStudentInfo()
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content: buildMsg([
        `你好${localInfo?.name ? '，' + localInfo.name : ''}！我是你的 AI 校园助手 🎒`,
        '',
        '我可以帮你：',
        '• 查看个人信息、课表、作业',
        '• 签到、查看出勤统计',
        '• 查询通知和公告',
        '',
        '点击下方快捷指令，或在输入框告诉我你想做什么！',
      ]),
      time: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
    },
  ])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [toolExecuting, setToolExecuting] = useState(false)
  const [toolName, setToolName] = useState('')
  const [uploading, setUploading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const abortRef = useRef<AbortController | null>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!localInfo) navigate('/login')
  }, [])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const addMessage = useCallback((role: 'user' | 'assistant', content: string, card?: any) => {
    const now = new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
    if (card) {
      // 先添加文本消息，再添加卡片
      setMessages((prev) => [
        ...prev,
        { role, content, card, time: now },
      ])
    } else {
      setMessages((prev) => [
        ...prev,
        { role, content, time: now },
      ])
    }
  }, [])

  const updateLastMessage = useCallback((content: string) => {
    setMessages((prev) => {
      const updated = [...prev]
      if (updated.length > 0 && updated[updated.length - 1].role === 'assistant') {
        updated[updated.length - 1] = { ...updated[updated.length - 1], content }
      }
      return updated
    })
  }, [])

  // ─── SSE 聊天请求（新协议）───
  const sendChatRequest = async (userMessages: { role: string; content: string }[]) => {
    if (!localInfo) return
    setLoading(true)
    setToolExecuting(false)
    setToolName('')

    const controller = new AbortController()
    abortRef.current = controller

    try {
      const resp = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: userMessages,
          student_id: localInfo.student_id,
        }),
        signal: controller.signal,
      })

      if (!resp.ok) {
        addMessage('assistant', `❌ 请求失败 (${resp.status})，请稍后重试`)
        setLoading(false)
        return
      }

      // 使用 TextDecoderStream + SSELineParser 原生解析 SSE，消除手动 buffer split
      const reader = resp.body!
        .pipeThrough(new TextDecoderStream())
        .pipeThrough(new SSELineParser())
        .getReader()

      let replyContent = ''
      let hasAssistantBubble = false

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        if (!value) continue

        const { event: currentEvent, data: rawData } = value

        switch (currentEvent) {
              case 'message': {
                // JSON: {"content": "文本"}
                try {
                  const parsed = JSON.parse(rawData)
                  if (parsed.content) {
                    replyContent += parsed.content
                    if (!hasAssistantBubble) {
                      setMessages((prev) => [
                        ...prev,
                        { role: 'assistant', content: replyContent, time: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) },
                      ])
                      hasAssistantBubble = true
                    } else {
                      updateLastMessage(replyContent)
                    }
                  }
                } catch {}
                break
              }
              case 'card': {
                // JSON: {title, type, rows}
                try {
                  const card = JSON.parse(rawData)
                  addMessage('assistant', '', card as CardData)
                } catch {}
                break
              }
              case 'tool_call': {
                // JSON: {name, args?, status}
                try {
                  const tc = JSON.parse(rawData)
                  if (tc.status === 'executing') {
                    setToolExecuting(true)
                    setToolName(tc.name || '')
                  } else if (tc.status === 'success' || tc.status === 'error') {
                    setToolExecuting(false)
                    setToolName('')
                  }
                } catch {}
                break
              }
              case 'error': {
                // JSON: {code, message}
                try {
                  const err = JSON.parse(rawData)
                  if (err.code === 'AUTH_EXPIRED') {
                    localStorage.removeItem('student_token')
                    localStorage.removeItem('student_info')
                    window.location.href = '/login'
                    return
                  }
                  addMessage('assistant', `❌ ${err.message || '处理出错'}`)
                } catch {}
                break
              }
              case 'done': {
                // 结束
                break
              }
            }
      }

      if (!replyContent.trim() && !hasAssistantBubble) {
        addMessage('assistant', '🤔 暂时没有获取到回复，请稍后再试')
      }
    } catch (err: any) {
      if (err.name !== 'AbortError') {
        addMessage('assistant', `❌ 请求出错：${err.message || '网络异常'}`)
      }
    } finally {
      setLoading(false)
      setToolExecuting(false)
      setToolName('')
      abortRef.current = null
    }
  }

  // ─── 发送消息 ───
  const handleSend = async () => {
    if (!input.trim() || loading) return
    const text = input.trim()
    setInput('')
    addMessage('user', text)

    const allMessages = messages
      .filter((m) => m.role !== 'assistant' || m.content || m.card)
      .concat([{ role: 'user' as const, content: text, time: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) }])
      .map((m) => ({ role: m.role, content: m.content }))

    await sendChatRequest(allMessages)
  }

  // ─── 快捷操作 ───
  const handleQuickAction = (actionText: string) => {
    if (loading) return
    addMessage('user', actionText)

    const allMessages = messages
      .filter((m) => m.role !== 'assistant' || m.content || m.card)
      .concat([{ role: 'user' as const, content: actionText, time: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) }])
      .map((m) => ({ role: m.role, content: m.content }))

    sendChatRequest(allMessages)
  }

  // 文件上传
  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    try {
      const formData = new FormData()
      formData.append('file', file)
      formData.append('filename', file.name)
      formData.append('upload_type', 'homework')
      const resp = await fetch('/api/upload', { method: 'POST', body: formData })
      const result = await resp.json()
      if (result.success) {
        const url = result.url || result.result || ''
        setInput(prev => prev + `\n[附件: ${file.name}](${url})`)
        addMessage('user', `上传了附件: ${file.name}`)
      } else {
        addMessage('assistant', `❌ 上传失败: ${result.message || '未知错误'}`)
      }
    } catch (err: any) {
      addMessage('assistant', `❌ 上传出错: ${err.message || '网络异常'}`)
    }
    setUploading(false)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  return (
    <div className="flex flex-col h-[calc(100vh-120px-env(safe-area-inset-top,0px)-env(safe-area-inset-bottom,0px))] pb-4">
      <div className="flex-1 overflow-y-auto space-y-2 mb-3 scrollbar-none px-1">
        {messages.map((msg, i) => (
          <div key={i}>
            <div className={'flex ' + (msg.role === 'user' ? 'justify-end' : 'justify-start')}>
              <div
                className={'max-w-[82%] rounded-2xl px-4 py-3 ' + (
                  msg.role === 'user'
                    ? 'bg-gradient-to-r from-[#FF8C42] to-[#FFA85E] text-white rounded-br-sm'
                    : 'bg-white shadow-sm rounded-bl-sm border border-gray-50'
                )}
              >
                {msg.role === 'assistant' && msg.content ? (
                  <div
                    className="text-[15px] text-[#2D2D2D] leading-[1.6] whitespace-pre-wrap break-words"
                    dangerouslySetInnerHTML={{
                      __html: msg.content
                        .replace(/\*\*(.+?)\*\*/g, '<strong style="color:#2D2D2D">$1</strong>')
                        .replace(/\n/g, '<br/>'),
                    }}
                  />
                ) : msg.role === 'user' ? (
                  <p className="text-[15px] text-white leading-[1.5] whitespace-pre-wrap break-words">{msg.content}</p>
                ) : null}
                <p className={'text-[10px] mt-1 ' + (msg.role === 'user' ? 'text-white/60' : 'text-[#BBBBBB]')}>
                  {msg.time}
                </p>
              </div>
            </div>
            {/* 卡片消息 */}
            {msg.card && <CardMessage card={msg.card} />}
          </div>
        ))}

        {/* 工具调用状态指示器 */}
        {toolExecuting && (
          <div className="flex justify-start">
            <div className="bg-white shadow-sm rounded-xl rounded-bl-sm px-4 py-3 flex items-center gap-2 border border-gray-50">
              <div className="flex gap-1">
                <div className="w-2 h-2 bg-[#FF8C42] rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                <div className="w-2 h-2 bg-[#FFA85E] rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                <div className="w-2 h-2 bg-[#FFC594] rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
              </div>
              <span className="text-sm text-[#888888]">
                🤖 {toolName === 'do_checkin' ? '正在签到...' : '正在处理...'}
              </span>
            </div>
          </div>
        )}

        {/* 普通的加载动画（只在首条消息流式输出前显示） */}
        {loading && !toolExecuting && messages[messages.length - 1]?.content === '' && !messages[messages.length - 1]?.card && (
          <div className="flex justify-start">
            <div className="bg-white shadow-soft rounded-lg rounded-bl-md px-4 py-3">
              <div className="flex gap-1.5">
                <div className="w-2 h-2 bg-[#FF8C42] rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                <div className="w-2 h-2 bg-[#FFA85E] rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                <div className="w-2 h-2 bg-[#FFC594] rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* 快捷指令 */}
      {messages.length <= 1 && !loading && (
        <div className="mb-3">
          <p className="text-xs text-[#888888] mb-2">👆 快捷指令</p>
          <div className="flex flex-wrap gap-2">
            {QUICK_ACTIONS.map((q) => (
              <button key={q.action} onClick={() => handleQuickAction(q.action)}
                className="flex items-center gap-1.5 px-3 py-2 bg-white rounded-full shadow-soft text-xs touch-feedback">
                <span>{q.icon}</span>
                <span className="text-[#555555]">{q.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="flex items-end gap-2 bg-white rounded-lg shadow-soft p-2">
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="输入你想做的事..."
          rows={1}
          className="flex-1 px-3 py-2 text-sm outline-none resize-none max-h-20 bg-transparent text-[#2D2D2D] placeholder:text-[#BBBBBB]"
        />
        <button
          onClick={handleSend}
          disabled={!input.trim() || loading}
          className="w-10 h-10 rounded-full bg-gradient-to-r from-[#FF8C42] to-[#FFA85E] flex items-center justify-center shrink-0 touch-feedback disabled:opacity-40"
        >
          <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 12h14M12 5l7 7-7 7" />
          </svg>
        </button>
      </div>
    </div>
  )
}
