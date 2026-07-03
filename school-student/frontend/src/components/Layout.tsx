import { Outlet, NavLink, useNavigate } from 'react-router-dom'
import { logout, getStudentInfo } from '../store/auth'

const navItems = [
  { path: '/',         label: '首页',    icon: '🏠' },
  { path: '/ai',       label: 'AI助手',  icon: '🤖' },
  { path: '/schedule', label: '课表',    icon: '📅' },
  { path: '/checkin',  label: '签到',    icon: '📍' },
  { path: '/homework', label: '作业',    icon: '📝' },
  { path: '/profile',  label: '我的',    icon: '👤' },
]

export default function Layout() {
  const navigate = useNavigate()
  const user = getStudentInfo()

  return (
    <div className="h5-container" style={{ paddingBottom: 'calc(64px + env(safe-area-inset-bottom, 0px))' }}>
      {/* 顶部栏 */}
      <div className="header-bar">
        <div className="header-inner">
          <div className="flex items-center gap-2">
            <span className="text-xl">🎒</span>
            <h1 className="text-lg font-bold text-[#2D2D2D]" style={{ fontFamily: "'Nunito','PingFang SC',sans-serif" }}>学生端</h1>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={() => navigate('/notifications')}
              className="relative touch-feedback p-1">
              <span className="text-xl">🔔</span>
              <span id="notif-badge-dot" className="notif-badge" style={{ display: "none" }}>0</span>
            </button>
            <span className="text-sm text-[#888888]">{user?.name}</span>
            <button
              onClick={() => { logout(); navigate('/login') }}
              className="text-xs text-[#888888] hover:text-[#FF5E7D] transition-colors touch-feedback"
            >
              退出
            </button>
          </div>
        </div>
      </div>

      {/* 主内容 */}
      <main className="px-[18px] py-4">
        <Outlet />
      </main>

      {/* 底部导航 */}
      <nav className="bottom-nav">
        <div className="bottom-nav-inner">
          {navItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/'}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 px-2 py-1 rounded-lg transition-colors touch-feedback ${
                  isActive ? 'text-[#FF8C42]' : 'text-[#BBBBBB]'
                }`
              }
            >
              <span className="text-xl leading-none">{item.icon}</span>
              <span className="text-[10px] font-medium">{item.label}</span>
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}
