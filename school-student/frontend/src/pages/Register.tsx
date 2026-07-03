import { useState, useEffect } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { register, getClassList } from '../api/mcp'

export default function Register() {
  const navigate = useNavigate()
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [classId, setClassId] = useState(0)
  const [classes, setClasses] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  const [studentId, setStudentId] = useState('')
  const [fetching, setFetching] = useState(true)

  useEffect(() => {
    getClassList().then((res) => {
      if (res.data?.class_list) setClasses(res.data.class_list)
    }).catch(() => {}).finally(() => setFetching(false))
  }, [])

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name || !phone || !password || !classId) { setError('请填写所有字段'); return }
    setLoading(true)
    setError('')
    try {
      const res = await register(phone, password, name, classId)
      setStudentId(res.data.student_id)
      setSuccess(true)
    } catch (err: any) {
      setError(err.response?.data?.detail || '注册失败')
    } finally {
      setLoading(false)
    }
  }

  if (success) {
    return (
      <div className="min-h-screen bg-[#FFF8F0] flex items-center justify-center p-4 safe-top">
        <div className="bg-white rounded-[18px] shadow-soft p-8 max-w-sm w-full text-center">
          <div className="w-16 h-16 bg-[#4ECB71]/10 rounded-full flex items-center justify-center mx-auto mb-4">
            <span className="text-3xl">✅</span>
          </div>
          <h2 className="text-2xl font-bold text-[#4ECB71] mb-2">注册成功！</h2>
          <p className="text-[#555555] text-sm mb-1">你的学号是：</p>
          <p className="text-xl font-bold text-[#2D2D2D] mb-4">{studentId}</p>
          <p className="text-[#888888] text-xs mb-6">请保存好学号，登录时使用</p>
          <button onClick={() => navigate('/login')} className="btn-primary touch-feedback">去登录</button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#FFF8F0] flex items-center justify-center p-4 safe-top">
      <div className="w-full max-w-sm">
        <div className="bg-white rounded-[18px] shadow-soft p-8">
          <div className="text-center mb-8">
            <span className="text-5xl">📝</span>
            <h1 className="text-2xl font-bold text-[#2D2D2D] mt-3" style={{ fontFamily: "'Nunito','PingFang SC',sans-serif" }}>学生注册</h1>
            <p className="text-sm text-[#888888] mt-1">注册校园账号</p>
          </div>
          {fetching ? (
            <div className="space-y-4">
              <div className="skeleton h-12 w-full rounded-lg" />
              <div className="skeleton h-12 w-full rounded-lg" />
              <div className="skeleton h-12 w-full rounded-lg" />
              <div className="skeleton h-12 w-full rounded-lg" />
              <div className="skeleton h-12 w-full rounded-lg mt-2" />
            </div>
          ) : (
            <form onSubmit={handleRegister} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-600 mb-1">姓名</label>
                <input type="text" value={name} onChange={(e) => setName(e.target.value)}
                  className="input-field" placeholder="请输入姓名" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-600 mb-1">手机号</label>
                <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)}
                  className="input-field" placeholder="请输入手机号" inputMode="numeric" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-600 mb-1">密码</label>
                <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
                  className="input-field" placeholder="请设置密码" autoComplete="new-password" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-600 mb-1">选择班级</label>
                <select value={classId} onChange={(e) => setClassId(Number(e.target.value))}
                  className="input-field">
                  <option value={0}>请选择班级</option>
                  {classes.map((c: any) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              {error && (
                <div className="bg-red-50 text-[#FF5E7D] text-sm px-4 py-2 rounded-lg">{error}</div>
              )}
              <button type="submit" disabled={loading} className="btn-primary touch-feedback">
                {loading ? '注册中...' : '注 册'}
              </button>
            </form>
          )}
          <p className="text-center text-sm text-[#888888] mt-6">
            已有账号？
            <Link to="/login" className="text-[#FF8C42] hover:text-primary-600 font-medium ml-1 touch-feedback inline-block">去登录</Link>
          </p>
        </div>
      </div>
    </div>
  )
}
