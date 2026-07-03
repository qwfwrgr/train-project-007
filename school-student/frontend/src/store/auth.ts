/**
 * 登录状态管理（localStorage 持久化）
 */

export interface StudentInfo {
  student_id: string
  name: string
  phone: string
  class_name?: string
  avatar?: string
}

export function saveToken(token: string) {
  localStorage.setItem('student_token', token)
}

export function getToken(): string | null {
  return localStorage.getItem('student_token')
}

export function saveStudentInfo(info: StudentInfo) {
  localStorage.setItem('student_info', JSON.stringify(info))
}

export function getStudentInfo(): StudentInfo | null {
  const raw = localStorage.getItem('student_info')
  return raw ? JSON.parse(raw) : null
}

export function logout() {
  localStorage.removeItem('student_token')
  localStorage.removeItem('student_info')
  localStorage.removeItem('lastNotifId')
  window.location.href = '/login'
}

export function isLoggedIn(): boolean {
  return !!getToken()
}
