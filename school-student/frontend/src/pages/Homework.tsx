import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { getPendingHomeworks, getAllHomeworks, getHomeworkGrades } from '../api/mcp'
import { getStudentInfo } from '../store/auth'

export default function Homework() {
  const navigate = useNavigate()
  const localInfo = getStudentInfo()
  const [tab, setTab] = useState<'pending' | 'all' | 'graded'>('pending')
  const [pending, setPending] = useState<any[]>([])
  const [all, setAll] = useState<any[]>([])
  const [grades, setGrades] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!localInfo) { navigate('/login'); return }
    const sid = localInfo.student_id
    Promise.all([
      getPendingHomeworks(sid).catch(() => ({ data: {} })),
      getAllHomeworks(sid).catch(() => ({ data: {} })),
      getHomeworkGrades(sid).catch(() => ({ data: {} })),
    ]).then(([p, a, g]) => {
      if (p.data?.homeworks || p.data?.pending_homeworks) setPending(p.data.homeworks || p.data.pending_homeworks)
      if (a.data?.homeworks || a.data?.all_homeworks) setAll(a.data.homeworks || a.data.all_homeworks)
      if (g.data?.grades || g.data?.homework_grades) setGrades(g.data.grades || g.data.homework_grades)
    }).finally(() => setLoading(false))
  }, [])

  const currentList = tab === 'pending' ? pending : tab === 'all' ? all : grades

  return (
    <div className="space-y-[18px] pb-4">
      <div className="flex gap-2">
        <button onClick={() => setTab('pending')}
          className={`tab-capsule touch-feedback ${tab === 'pending' ? 'active' : ''}`}>待交</button>
        <button onClick={() => setTab('all')}
          className={`tab-capsule touch-feedback ${tab === 'all' ? 'active' : ''}`}>全部</button>
        <button onClick={() => setTab('graded')}
          className={`tab-capsule touch-feedback ${tab === 'graded' ? 'active' : ''}`}>成绩</button>
      </div>

      <div className="space-y-3">
        {loading ? (
          <div className="space-y-3">
            <div className="skeleton h-20 w-full rounded-lg" />
            <div className="skeleton h-20 w-full rounded-lg" />
          </div>
        ) : currentList.length === 0 ? (
          <div className="empty-state">
            <span className="icon">📝</span>
            <p className="text">{tab === 'pending' ? '暂无待交作业' : tab === 'all' ? '暂无作业' : '暂无成绩'}</p>
          </div>
        ) : (
          currentList.map((item: any, i: number) => (
            <div key={item.id || i} className="card touch-feedback cursor-pointer"
              onClick={() => tab !== 'graded' && navigate(`/homework/${item.id}`)}>
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-[#2D2D2D]">{item.title}</p>
                  <p className="text-xs text-[#888888] mt-0.5">{item.course_name || ''}</p>
                  {tab === 'pending' && item.deadline && (
                    <p className="text-xs text-[#FF5E7D] mt-0.5">截止: {item.deadline}</p>
                  )}
                </div>
                {tab === 'graded' && item.score != null ? (
                  <span className="text-lg font-bold text-[#4ECB71] shrink-0">{item.score}分</span>
                ) : (
                  <span className={`text-xs px-3 py-1 rounded-full shrink-0 ${item.submitted ? 'tag-green' : 'tag-orange'}`}>
                    {item.submitted ? '已交' : '待交'}
                  </span>
                )}
              </div>
              {tab === 'graded' && item.comment && (
                <p className="text-xs text-[#555555] mt-2">评语: {item.comment}</p>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  )
}
