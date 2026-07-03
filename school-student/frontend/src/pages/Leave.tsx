import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { applyLeave, getCourses } from '../api/mcp'
import { getStudentInfo } from '../store/auth'

export default function Leave() {
  const navigate = useNavigate()
  const localInfo = getStudentInfo()
  const [courseId, setCourseId] = useState(0)
  const [reason, setReason] = useState('')
  const [courses, setCourses] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState('')
  const [fetching, setFetching] = useState(true)

  useEffect(() => {
    if (!localInfo) { navigate('/login'); return }
    getCourses(localInfo.student_id).then((res) => {
      const list = res.data?.courses || []
      if (list.length > 0) { setCourses(list); return }
      // 如果 courses 不在 data 里，可能是直接返回了数组或其他格式
      if (Array.isArray(res.data)) setCourses(res.data)
    }).catch(() => {}).finally(() => setFetching(false))
  }, [])

  const handleSubmit = async () => {
    if (!courseId || !reason || !localInfo) return
    setLoading(true)
    setError('')
    try {
      await applyLeave(courseId, reason)
      setSuccess(true)
    } catch (err: any) {
      setError(err?.response?.data?.detail || err?.message || '请假提交失败，请稍后重试')
    }
    setLoading(false)
  }

  if (success) {
    return (
      <div className="card text-center py-8">
        <span className="text-5xl">✅</span>
        <p className="text-lg font-semibold text-[#4ECB71] mt-3">请假申请已提交</p>
        <p className="text-sm text-[#888888] mt-1">等待教师审批</p>
        <button onClick={() => navigate('/')} className="btn-primary touch-feedback mt-6 max-w-[200px]">返回首页</button>
      </div>
    )
  }

  return (
    <div className="space-y-[18px] pb-4">
      {fetching ? (
        <div className="space-y-4">
          <div className="skeleton h-12 w-full rounded-lg" />
          <div className="skeleton h-32 w-full rounded-lg" />
          <div className="skeleton h-12 w-full rounded-lg" />
        </div>
      ) : (
        <div className="card space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-600 mb-1">选择课程</label>
            <select value={courseId} onChange={(e) => setCourseId(Number(e.target.value))}
              className="input-field">
              <option value={0}>请选择课程</option>
              {courses.map((c: any) => (<option key={c.id} value={c.id}>{c.name}</option>))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-600 mb-1">请假原因</label>
            <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={4}
              className="input-field resize-none" placeholder="请详细描述请假原因..." />
          </div>
          {error && (
            <div className="bg-red-50 border border-red-100 text-[#FF5E7D] text-sm px-4 py-3 rounded-lg">{error}</div>
          )}
          <button onClick={handleSubmit} disabled={loading || !courseId || !reason}
            className="btn-primary touch-feedback">{loading ? '提交中...' : '提交申请'}</button>
        </div>
      )}
    </div>
  )
}
