import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { getOperationLogs } from '../api/mcp'
import { getStudentInfo } from '../store/auth'

export default function OperationLogs() {
  const navigate = useNavigate()
  const localInfo = getStudentInfo()
  const [logs, setLogs] = useState<any[]>([])
  const [filter, setFilter] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!localInfo) { navigate('/login'); return }
    getOperationLogs(filter ? { action_type: filter } : undefined)
      .then((res) => { if (res.data?.logs) setLogs(res.data.logs) })
      .catch(() => {}).finally(() => setLoading(false))
  }, [filter])

  const actionLabels: Record<string, string> = {
    login: '登录', checkin: '签到', homework_submit: '交作业', leave: '请假',
  }

  return (
    <div className="space-y-[18px] pb-4">
      <button onClick={() => navigate(-1)} className="text-sm text-[#FF8C42] touch-feedback inline-block">← 返回</button>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {['', 'login', 'checkin', 'homework_submit', 'leave'].map((t) => (
          <button key={t} onClick={() => { setFilter(t); setLoading(true) }}
            className={`tab-capsule text-xs touch-feedback ${filter === t ? 'active' : ''}`}>
            {t ? actionLabels[t] || t : '全部'}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-2">
          <div className="skeleton h-16 w-full rounded-lg" />
          <div className="skeleton h-16 w-full rounded-lg" />
        </div>
      ) : logs.length === 0 ? (
        <div className="empty-state">
          <span className="icon">📋</span>
          <p className="text">暂无操作记录</p>
        </div>
      ) : (
        <div className="space-y-2">
          {logs.map((log: any, i: number) => (
            <div key={log.id || i} className="card log-entry">
              <div className="flex items-center gap-2 mb-1">
                <span className="tag-orange text-[10px]">{actionLabels[log.action_type] || log.action_type}</span>
                <span className="text-[10px] text-[#BBBBBB]">{log.created_at || ''}</span>
              </div>
              <p className="text-sm text-[#2D2D2D]">{log.content}</p>
              {log.result && <p className="text-xs text-[#888888] mt-0.5">{log.result}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
