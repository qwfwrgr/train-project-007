import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { getStudentInfo, getTodaySchedule, getPendingHomeworks, getCheckinStats } from '../api/mcp'
import { getStudentInfo as getLocalInfo } from '../store/auth'

export default function Home() {
  const navigate = useNavigate()
  const localInfo = getLocalInfo()
  const [info, setInfo] = useState<any>(null)
  const [schedule, setSchedule] = useState<any[]>([])
  const [pendingCount, setPendingCount] = useState(0)
  const [attendance, setAttendance] = useState('--')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!localInfo) return
    const sid = localInfo.student_id
    Promise.all([
      getStudentInfo(sid).catch(() => null),
      getTodaySchedule(sid).catch(() => null),
      getPendingHomeworks(sid).catch(() => null),
      getCheckinStats(sid).catch(() => null),
    ]).then(([infoRes, scheduleRes, homeworkRes, statsRes]) => {
      if (infoRes?.data) setInfo(infoRes.data)
      if (scheduleRes?.data) setSchedule(scheduleRes.data.courses || scheduleRes.data.schedule || [])
      if (homeworkRes?.data) setPendingCount(homeworkRes.data.count || homeworkRes.data.total || 0)
      if (statsRes?.data) setAttendance(statsRes.data.rate || statsRes.data.attendance_rate || '--')
    }).finally(() => setLoading(false))
  }, [localInfo])

  const quickActions = [
    { icon: '📌', label: '签到', path: '/checkin', color: 'bg-[#FFF3E8] text-[#FF8C42]' },
    { icon: '📝', label: '交作业', path: '/homework', color: 'bg-[#E8F8EE] text-[#4ECB71]' },
    { icon: '📋', label: '请假', path: '/leave', color: 'bg-[#FFF3E8] text-[#FF8C42]' },
    { icon: '📅', label: '课表', path: '/schedule', color: 'bg-[#E8F8EE] text-[#4ECB71]' },
  ]

  return (
    <div className="space-y-[18px]">
      {/* 个人信息卡片 */}
      <div className="card">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-full bg-gradient-to-br from-[#FF8C42] to-[#FFA85E] flex items-center justify-center text-white text-xl font-bold">
            {localInfo?.name?.[0] || '?'}
          </div>
          <div className="flex-1">
            <h2 className="text-lg font-bold text-[#2D2D2D]">{localInfo?.name || '加载中...'}</h2>
            <p className="text-sm text-[#888888]">{info?.class || info?.class_name || ''}</p>
            <p className="text-xs text-[#BBBBBB]">学号: {localInfo?.student_id || ''}</p>
          </div>
        </div>
      </div>

      {/* 快捷操作 */}
      <div>
        <h3 className="text-base font-semibold text-[#2D2D2D] mb-3" style={{ fontFamily: "'Nunito','PingFang SC',sans-serif" }}>快捷操作</h3>
        <div className="grid grid-cols-4 gap-3">
          {quickActions.map((action) => (
            <button
              key={action.path}
              onClick={() => navigate(action.path)}
              className={`flex flex-col items-center gap-2 py-4 rounded-lg transition-all active:scale-95 ${action.color}`}
            >
              <span className="text-2xl">{action.icon}</span>
              <span className="text-xs font-medium">{action.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* 待办 + 出勤 */}
      <div className="grid grid-cols-2 gap-3">
        <div className="card flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-[#FFF3E8] flex items-center justify-center text-lg">📝</div>
          <div>
            <p className="text-2xl font-bold text-[#FF8C42]}">{pendingCount}</p>
            <p className="text-xs text-[#888888]">待交作业</p>
          </div>
        </div>
        <div className="card flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-[#E8F8EE] flex items-center justify-center text-lg">📊</div>
          <div>
            <p className="text-2xl font-bold text-[#4ECB71]}">{attendance}%</p>
            <p className="text-xs text-[#888888]">出勤率</p>
          </div>
        </div>
      </div>

      {/* 今日课表 */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-base font-semibold text-[#2D2D2D]" style={{ fontFamily: "'Nunito','PingFang SC',sans-serif" }}>今日课表</h3>
          <button onClick={() => navigate('/schedule')} className="text-xs text-[#FF8C42] font-medium">查看全部 →</button>
        </div>
        <div className="card space-y-3">
          {loading ? (
            <p className="text-sm text-[#888888] text-center py-4">加载中...</p>
          ) : schedule.length === 0 ? (
            <p className="text-sm text-[#888888] text-center py-4">今天没有课程安排 🎉</p>
          ) : (
            schedule.map((c: any, i: number) => (
              <div key={i}>
                {i > 0 && <hr className="divider-dashed" />}
                <div className="flex items-start gap-4">
                  <div className="text-center min-w-[60px]">
                    <p className="schedule-time">{c.start_time || ''}</p>
                    <p className="text-xs text-[#888888]">{c.end_time || ''}</p>
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-[#2D2D2D]">{c.name || c.course_name || ''}</p>
                    <p className="text-xs text-[#888888] mt-0.5">{c.teacher || ''}</p>
                    <p className="text-xs text-[#888888]">{c.location || ''}</p>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
