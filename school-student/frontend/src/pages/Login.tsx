import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { login } from '../api/mcp'
import { saveToken, saveStudentInfo } from '../store/auth'
import { startPolling } from '../api/notifications'

export default function Login() {
  const navigate = useNavigate()
  const [account, setAccount] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!account || !password) { setError('请输入账号和密码'); return }
    setLoading(true)
    setError('')
    try {
      const res = await login(account, password)
      const { token, student_id, name } = res.data
      saveToken(token)
      saveStudentInfo({ student_id, name, phone: account })
      startPolling(student_id)
      window.location.href = '/ai'
    } catch (err: any) {
      setError(err.response?.data?.detail || '登录失败，请重试')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#FFF8F0] flex items-center justify-center p-4 safe-top">
      <div className="w-full max-w-sm">
        <div className="bg-white rounded-[18px] shadow-soft p-8">
          <div className="text-center mb-8">
            <span className="text-5xl">🎒</span>
            <h1 className="text-2xl font-bold text-[#2D2D2D] mt-3" style={{ fontFamily: "'Nunito','PingFang SC',sans-serif" }}>学生端</h1>
            <p className="text-sm text-[#888888] mt-1">校园助手 · 学生登录</p>
          </div>
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-600 mb-1">学号 / 手机号</label>
              <input type="text" value={account} onChange={(e) => setAccount(e.target.value)}
                className="input-field" placeholder="请输入学号或手机号" autoComplete="username" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-600 mb-1">密码</label>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
                className="input-field" placeholder="请输入密码" autoComplete="current-password" />
            </div>
            {error && (
              <div className="bg-red-50 text-[#FF5E7D] text-sm px-4 py-2 rounded-lg">{error}</div>
            )}
            <button type="submit" disabled={loading} className="btn-primary touch-feedback">
              {loading ? '登录中...' : '登 录'}
            </button>
          </form>
          <p className="text-center text-sm text-[#888888] mt-6">
            还没有账号？
            <Link to="/register" className="text-[#FF8C42] hover:text-primary-600 font-medium ml-1 touch-feedback inline-block">立即注册</Link>
          </p>
        </div>
      </div>
    </div>
  )
}
