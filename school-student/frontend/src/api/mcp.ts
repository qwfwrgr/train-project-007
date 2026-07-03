import axios from 'axios'

const api = axios.create({
  baseURL: '/api',
  timeout: 15000,
})

// 从 localStorage 获取当前学生 ID
function getStudentId(): string {
  try {
    const info = localStorage.getItem('student_info')
    if (info) {
      const parsed = JSON.parse(info)
      return parsed.student_id || ''
    }
  } catch {}
  return ''
}

// 请求拦截器 — 自动附加 token 和 student_id
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('student_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  // 自动附加 student_id 到 params（如果没有显式传入）
  if (config.params && !config.params.student_id) {
    const sid = getStudentId()
    if (sid) {
      config.params.student_id = sid
    }
  }
  return config
})

// 响应拦截器 — 401 跳登录
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('student_token')
      localStorage.removeItem('student_info')
      window.location.href = '/login'
    }
    return Promise.reject(err)
  }
)

// ─── 认证 ───
export const login = (account: string, password: string) =>
  api.post('/login', { account, password })

export const logout = (studentId?: string) =>
  api.post('/logout', { student_id: studentId || getStudentId() })

export const register = (phone: string, password: string, name: string, class_id: number) =>
  api.post('/register', { phone, password, name, class_id })

export const getClassList = () => api.get('/class-list')

// ─── 学生信息 ───
export const getStudentInfo = (studentId?: string) =>
  api.get('/student/info', { params: { student_id: studentId || getStudentId() } })

// ─── 课表 ───
export const getTodaySchedule = (studentId?: string) =>
  api.get('/schedule/today', { params: { student_id: studentId || getStudentId() } })

export const getSchedule = (studentId?: string, dayOfWeek?: number) => {
  const params: any = { student_id: studentId || getStudentId() }
  if (dayOfWeek !== undefined) params.day_of_week = dayOfWeek
  return api.get('/schedule', { params })
}

export const getCourses = (studentId?: string) =>
  api.get('/courses', { params: { student_id: studentId || getStudentId() } })

// ─── 签到 ───
export const doCheckin = (studentId?: string) =>
  api.post('/checkin', { student_id: studentId || getStudentId() })

export const getCheckinRecords = (studentId?: string, days?: number) =>
  api.get('/checkin/records', { params: { student_id: studentId || getStudentId(), days: days || 7 } })

export const getCheckinStats = (studentId?: string, days?: number) =>
  api.get('/checkin/stats', { params: { student_id: studentId || getStudentId(), days: days || 30 } })

// ─── 作业 ───
export const getPendingHomeworks = (studentId?: string) =>
  api.get('/homeworks/pending', { params: { student_id: studentId || getStudentId() } })

export const getAllHomeworks = (studentId?: string) =>
  api.get('/homeworks/all', { params: { student_id: studentId || getStudentId() } })

export const getHomeworkDetail = (homeworkId: number, studentId?: string) =>
  api.get(`/homeworks/${homeworkId}`, { params: { student_id: studentId || getStudentId() } })

export const submitHomework = (homeworkId: number, content: string, studentId?: string) =>
  api.post('/homeworks/submit', {
    student_id: studentId || getStudentId(),
    homework_id: homeworkId,
    content,
  })

export const getHomeworkGrades = (studentId?: string) =>
  api.get('/homeworks/grades/all', { params: { student_id: studentId || getStudentId() } })

// ─── 请假 ───
export const applyLeave = (courseId: number, reason: string, studentId?: string) =>
  api.post('/leave', {
    student_id: studentId || getStudentId(),
    course_id: courseId,
    reason,
  })

export const getLeaveRecords = (studentId?: string) =>
  api.get('/leave/records', { params: { student_id: studentId || getStudentId() } })

// ─── 本地功能 ───
export const getOperationLogs = (params?: { action_type?: string; limit?: number }) =>
  api.get('/local/logs', { params })

export const getMemos = () => api.get('/local/memos')
export const createMemo = (data: { title: string; content: string; is_important?: boolean }) =>
  api.post('/local/memos', data)
export const updateMemo = (id: number, data: any) => api.put(`/local/memos/${id}`, data)
export const deleteMemo = (id: number) => api.delete(`/local/memos/${id}`)

export const getFavorites = () => api.get('/local/favorites')
export const addFavorite = (courseId: number) => api.post(`/local/favorites/${courseId}`)
export const removeFavorite = (courseId: number) => api.delete(`/local/favorites/${courseId}`)

export const getLocalNotifications = (params?: { notif_type?: string; limit?: number }) =>
  api.get('/local/notifications', { params })
export const markNotifRead = (notifId: number) =>
  api.put(`/local/notifications/${notifId}/read`)

// ─── 通知/公告 ───
export const getNotifications = (studentId?: string) =>
  api.get('/notifications', { params: { student_id: studentId || getStudentId() } })

export const getAnnouncements = (studentId?: string) =>
  api.get('/announcements', { params: { student_id: studentId || getStudentId() } })

export const mcpReconnect = () => api.post('/mcp/reconnect')

export default api
