import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { doCheckin, getCheckinRecords, getCheckinStats } from '../api/mcp'
import { getStudentInfo } from '../store/auth'

export default function Checkin() {
  const navigate = useNavigate()
  const localInfo = getStudentInfo()

  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [records, setRecords] = useState<any[]>([])
  const [stats, setStats] = useState<any>(null)
  const [tab, setTab] = useState<'checkin' | 'records'>('checkin')
  const [pageLoading, setPageLoading] = useState(true)

  useEffect(() => {
    if (!localInfo) { navigate('/login'); return }
    loadData()
  }, [])

  const loadData = async () => {
    if (!localInfo) return
    const sid = localInfo.student_id
    const [recRes, statRes] = await Promise.all([
      getCheckinRecords(sid).catch(() => null),
      getCheckinStats(sid).catch(() => null),
    ])
    if (recRes?.data) setRecords(recRes.data.records || recRes.data.checkins || [])
    if (statRes?.data) setStats(statRes.data)
    setPageLoading(false)
  }

  const handleCheckin = async () => {
    if (!localInfo) return
    setLoading(true)
    setMessage('')
    try {
      const res = await doCheckin()
      setMessage(res.data.message || '✅ 签到成功！')

      loadData()
    } catch (err: any) {
      setMessage(err.response?.data?.detail || '❌ 签到失败')
    } finally {
      setLoading(false)
    }
  }

  const getStatusLabel = (s: string) => {
    if (s === 'normal') return { text: '正常', cls: 'tag-green' }
    if (s === 'late') return { text: '迟到', cls: 'tag-orange' }
    return { text: s, cls: 'tag-orange' }
  }

  return (
    <div className="space-y-[18px] pb-4">
      <div className="flex gap-2">
        <button onClick={() => setTab('checkin')}
          className={`tab-capsule touch-feedback ${tab === 'checkin' ? 'active' : ''}`}>签到</button>
        <button onClick={() => setTab('records')}
          className={`tab-capsule touch-feedback ${tab === 'records' ? 'active' : ''}`}>记录</button>
      </div>

      {tab === 'checkin' ? (
        <>
          <div className="card">
            <div className="text-center mb-6">
              <span className="text-5xl">📌</span>
              <p className="text-sm text-[#888888] mt-2">点击下方按钮自动签到</p>
            </div>
            <button onClick={handleCheckin} disabled={loading}
              className="btn-primary touch-feedback text-lg py-4">
              {loading ? '⏳ 签到中...' : '📍 自动签到'}
            </button>
            {message && (
              <div className={`mt-4 text-sm text-center font-medium ${message.includes('✅') ? 'text-[#4ECB71]' : 'text-[#FF5E7D]'}`}>
                {message}
              </div>
            )}
          </div>

          {stats && (
            <div className="card">
              <h3 className="text-sm font-semibold text-[#2D2D2D] mb-3">出勤统计</h3>
              <div className="flex items-center justify-around text-center">
                <div>
                  <p className="text-2xl font-bold text-[#4ECB71]">{stats.rate || stats.attendance_rate || 0}%</p>
                  <p className="text-xs text-[#888888]">出勤率</p>
                </div>
                <div className="w-px h-10 bg-[#F0E8E0]" />
                <div>
                  <p className="text-2xl font-bold text-[#2D2D2D]">{stats.total || stats.total_checkins || 0}</p>
                  <p className="text-xs text-[#888888]">总签到</p>
                </div>
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="card space-y-3">
          <h3 className="text-sm font-semibold text-[#2D2D2D]">签到记录</h3>
          {pageLoading ? (
            <div className="space-y-3">
              <div className="skeleton h-12 w-full" />
              <div className="skeleton h-12 w-full" />
              <div className="skeleton h-12 w-full" />
            </div>
          ) : records.length === 0 ? (
            <div className="empty-state">
              <span className="icon">📋</span>
              <p className="text">暂无签到记录</p>
            </div>
          ) : (
            records.map((r: any, i: number) => (
              <div key={r.id || i} className="flex items-center justify-between py-2">
                <div>
                  <p className="text-sm font-medium text-[#2D2D2D]">{r.course_name || ''}</p>
                  <p className="text-xs text-[#888888]">{r.date || ''}</p>
                </div>
                <span className={getStatusLabel(r.status).cls}>{getStatusLabel(r.status).text}</span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  )
}
