import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { clearUnreadCount, getAnnouncementHistory } from '../api/notifications'
import { getNotifications } from '../api/mcp'
import { getStudentInfo } from '../store/auth'

export default function Notifications() {
  const navigate = useNavigate()
  const localInfo = getStudentInfo()
  const [tab, setTab] = useState<'notif' | 'announce'>('notif')
  const [notifications, setNotifications] = useState<any[]>([])
  const [announcements, setAnnouncements] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!localInfo) { navigate('/login'); return }
    const sid = localInfo.student_id
    Promise.all([
      getNotifications(sid).catch(() => ({ data: {} })),
      getAnnouncementHistory(100).catch(() => ({ announcements: [] })),
    ]).then(([n, a]) => {
      if (n.data?.notifications) setNotifications(n.data.notifications)
      if (a.announcements) setAnnouncements(a.announcements)
    }).finally(() => setLoading(false))
    clearUnreadCount()
}, [])

  return (
    <div className="space-y-[18px] pb-4">
      <div className="flex gap-2">
        <button onClick={() => setTab('notif')}
          className={`tab-capsule touch-feedback ${tab === 'notif' ? 'active' : ''}`}>通知</button>
        <button onClick={() => setTab('announce')}
          className={`tab-capsule touch-feedback ${tab === 'announce' ? 'active' : ''}`}>公告</button>
      </div>

      {loading ? (
        <div className="space-y-3">
          <div className="skeleton h-20 w-full rounded-lg" />
          <div className="skeleton h-20 w-full rounded-lg" />
        </div>
      ) : tab === 'notif' ? (
        <div className="space-y-3">
          {notifications.length === 0 ? (
            <div className="empty-state">
              <span className="icon">🔔</span>
              <p className="text">暂无新通知</p>
            </div>
          ) : notifications.map((n: any, i: number) =>
              <div key={n.id || i} className="card flex gap-3 items-start">
                <span className="text-2xl leading-none mt-0.5">{({grade:"📝",leave:"📋",announcement:"📢",notification:"🔔"}[n.notif_type as string]||"🔔")}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-[#2D2D2D]">{n.title}</p>
                  <p className="text-xs text-[#555555] mt-1 leading-relaxed">{n.content}</p>
                  {n.time && <p className="text-[10px] text-[#BBBBBB] mt-1.5">{n.time}</p>}
                </div>
              </div>
            )}
        </div>
      ) : (
        <div className="space-y-3">
          {announcements.length === 0 ? (
            <div className="empty-state">
              <span className="icon">📢</span>
              <p className="text">暂无公告</p>
            </div>
          ) : announcements.map((a: any, i: number) => (
              <div key={a.id || i} className="card">
                <div className="flex items-center gap-2 mb-2">
                  <span className="tag-orange text-[10px]">公告</span>
                  <span className="text-[10px] text-[#BBBBBB]">{a.time || ''}</span>
                </div>
                <p className="text-sm font-semibold text-[#2D2D2D]">{a.title}</p>
                <p className="text-xs text-[#555555] mt-1 leading-relaxed">{a.content}</p>
              </div>
            ))}
        </div>
      )}
    </div>
  )
}
