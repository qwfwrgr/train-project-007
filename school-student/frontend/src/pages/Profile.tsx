import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { getStudentInfo } from '../api/mcp'
import { getStudentInfo as getLocalInfo, logout } from '../store/auth'

export default function Profile() {
  const navigate = useNavigate()
  const localInfo = getLocalInfo()
  const [info, setInfo] = useState<any>(null)

  useEffect(() => {
    if (!localInfo) { navigate('/login'); return }
    getStudentInfo(localInfo.student_id).then((res) => {
      if (res.data) setInfo(res.data)
    }).catch(() => {})
  }, [])

  const menuItems = [
    { icon: '📋', label: '操作记录', path: '/logs', desc: '查看操作历史' },
  ]

  return (
    <div className="space-y-[18px] pb-4">
      <div className="card">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[#FF8C42] to-[#FFA85E] flex items-center justify-center text-white text-2xl font-bold shrink-0">
            {localInfo?.name?.[0] || '?'}
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="text-xl font-bold text-[#2D2D2D] truncate">{localInfo?.name || ''}</h2>
            <p className="text-sm text-[#888888]">{info?.class || info?.class_name || ''}</p>
            <p className="text-xs text-[#BBBBBB]">学号: {localInfo?.student_id || ''}</p>
          </div>
        </div>
        <hr className="divider-dashed" />
        <div className="flex justify-between text-sm">
          <span className="text-[#888888]">手机号</span>
          <span className="text-[#2D2D2D]">{info?.phone || localInfo?.phone || ''}</span>
        </div>
      </div>

      <div className="card divide-y divide-[#F0EBE5]">
        {menuItems.map((item, i) => (
          <div key={i} className="flex items-center justify-between py-3.5 touch-feedback cursor-pointer"
            onClick={() => navigate(item.path)}>
            <div className="flex items-center gap-3">
              <span className="text-lg">{item.icon}</span>
              <div>
                <p className="text-sm text-[#2D2D2D]">{item.label}</p>
                {item.desc && <p className="text-xs text-[#BBBBBB]">{item.desc}</p>}
              </div>
            </div>
            <span className="text-[#BBBBBB] text-lg">›</span>
          </div>
        ))}
      </div>

      <button onClick={() => { logout(); navigate('/login') }}
        className="w-full py-3.5 text-sm font-medium text-[#FF5E7D] bg-white rounded-lg shadow-soft touch-feedback">
        退出登录
      </button>
    </div>
  )
}
