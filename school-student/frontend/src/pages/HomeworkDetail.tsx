import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { getHomeworkDetail, submitHomework } from '../api/mcp'
import { getStudentInfo } from '../store/auth'

export default function HomeworkDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const localInfo = getStudentInfo()
  const [detail, setDetail] = useState<any>(null)
  const [content, setContent] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!localInfo || !id) { navigate('/login'); return }
    getHomeworkDetail(Number(id), localInfo.student_id).then((res) => {
      if (res.data?.homework) setDetail(res.data.homework)
    }).catch(() => {}).finally(() => setLoading(false))
  }, [id])

  const handleSubmit = async () => {
    if (!localInfo || !id || !content) return
    setSubmitting(true)
    try { await submitHomework(Number(id), content); setSubmitted(true) }
    catch {}
    setSubmitting(false)
  }

  if (loading) return (
    <div className="space-y-[18px]">
      <div className="skeleton h-6 w-16" />
      <div className="skeleton h-40 w-full rounded-lg" />
      <div className="skeleton h-32 w-full rounded-lg" />
    </div>
  )

  if (!detail) return (
    <div className="empty-state">
      <span className="icon">📝</span>
      <p className="text">作业不存在</p>
    </div>
  )

  if (submitted) return (
    <div className="card text-center py-8">
      <span className="text-5xl">✅</span>
      <p className="text-lg font-semibold text-[#4ECB71] mt-3">提交成功！</p>
      <button onClick={() => navigate('/homework')} className="btn-primary touch-feedback mt-6 max-w-[200px]">返回作业列表</button>
    </div>
  )

  return (
    <div className="space-y-[18px] pb-4">
      <button onClick={() => navigate(-1)} className="text-sm text-[#FF8C42] touch-feedback inline-block">← 返回</button>
      <div className="card space-y-3">
        <h2 className="text-lg font-bold text-[#2D2D2D]">{detail.title}</h2>
        <p className="text-xs text-[#888888]">{detail.course_name || ''}</p>
        {detail.deadline && <p className="text-xs text-[#FF5E7D]">截止时间: {detail.deadline}</p>}
        <hr className="divider-dashed" />
        <p className="text-sm text-[#555555] leading-relaxed">{detail.description || '暂无描述'}</p>
      </div>

      {detail.submitted ? (
        <div className="card text-center py-6">
          <span className="tag-green">已提交</span>
          {detail.score != null && (
            <p className="text-sm text-[#888888] mt-2">得分: <span className="text-lg font-bold text-[#4ECB71]">{detail.score}分</span></p>
          )}
          {detail.comment && <p className="text-xs text-[#555555] mt-1">评语: {detail.comment}</p>}
        </div>
      ) : (
        <div className="card space-y-4">
          <h3 className="text-sm font-semibold text-[#2D2D2D]">提交作业</h3>
          <textarea value={content} onChange={(e) => setContent(e.target.value)} rows={6}
            className="input-field resize-none" placeholder="输入作业内容..." />
          <button onClick={handleSubmit} disabled={submitting || !content}
            className="btn-primary touch-feedback">{submitting ? '提交中...' : '提交作业'}</button>
        </div>
      )}
    </div>
  )
}
