import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { getSchedule } from '../api/mcp'
import { getStudentInfo } from '../store/auth'

const DAYS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']

export default function Schedule() {
  const navigate = useNavigate()
  const localInfo = getStudentInfo()
  const [day, setDay] = useState(new Date().getDay() || 7)
  const [courses, setCourses] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!localInfo) { navigate('/login'); return }
    loadSchedule(day)
  }, [day])

  const loadSchedule = async (d: number) => {
    if (!localInfo) return
    setLoading(true)
    try {
      const res = await getSchedule(localInfo.student_id, d)
      setCourses(res.data?.courses || res.data?.schedule || [])
    } catch { setCourses([]) }
    finally { setLoading(false) }
  }

  return (
    <div className="space-y-[18px] pb-4">
      {/* 星期选择 */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
        {DAYS.map((label, i) => (
          <button key={i} onClick={() => setDay(i + 1)}
            className={`tab-capsule text-xs whitespace-nowrap touch-feedback ${day === i + 1 ? 'active' : ''}`}>
            {label}
          </button>
        ))}
      </div>

      <div className="card space-y-3">
        {loading ? (
          <div className="space-y-4 py-4">
            <div className="skeleton h-16 w-full" />
            <div className="skeleton h-16 w-full" />
            <div className="skeleton h-16 w-full" />
          </div>
        ) : courses.length === 0 ? (
          <div className="empty-state">
            <span className="icon">🎉</span>
            <p className="text">当天没有课程安排</p>
          </div>
        ) : (
          courses.map((c: any, i: number) => (
            <div key={i}>
              {i > 0 && <hr className="divider-dashed" />}
              <div className="flex items-start gap-4">
                <div className="text-center min-w-[65px] shrink-0">
                  <p className="schedule-time">{c.start_time || ''}</p>
                  <p className="text-xs text-[#888888]">{c.end_time || ''}</p>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-[#2D2D2D] truncate">{c.name || c.course_name || ''}</p>
                  <p className="text-xs text-[#888888] mt-0.5 truncate">👨‍🏫 {c.teacher || ''}</p>
                  <p className="text-xs text-[#888888] truncate">📍 {c.location || ''}</p>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
