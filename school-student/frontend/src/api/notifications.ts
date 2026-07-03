/**
 * 通知轮询 + Toast 推送（去重版）
 * 每 3 秒轮询通知，每 10 秒轮询公告，后端已做去重
 */

import { getNotifications, getAnnouncements } from './mcp'
import axios from 'axios'

let pollTimer: number | null = null
let annPollTimer: number | null = null

// Toast 类型 -> 图标映射
const TOAST_ICONS: Record<string, string> = {
  grade: "📝",
  leave: "📋",
  announcement: "📢",
  notification: "🔔",
}

let toastQueue: any[] = []
let isShowing = false

function showNext() {
  if (toastQueue.length === 0 || isShowing) return
  isShowing = true
  const n = toastQueue.shift()!
  const icon = TOAST_ICONS[n.notif_type] || "🔔"
  const t = document.createElement('div')
  t.className = 'notif-toast'
  t.innerHTML = `
    <div class="toast-icon">${icon}</div>
    <div class="toast-body">
      <div class="toast-title">${n.title}</div>
      <div class="toast-msg">${n.content}</div>
      ${n.time ? `<div class="toast-time">${n.time}</div>` : ''}
    </div>`
  document.body.appendChild(t)
  requestAnimationFrame(() => t.classList.add('show'))
  setTimeout(() => {
    t.classList.remove('show')
    setTimeout(() => {
      t.remove()
      isShowing = false
      showNext()
    }, 400)
  }, 5000)
}

function showToast(n: any) {
  toastQueue.push(n)
  showNext()
}

// 未读数量（通知+公告合并）
let _unreadCount = 0
export function getUnreadCount(): number { return _unreadCount }
export function clearUnreadCount() { _unreadCount = 0; updateBadge() }

function updateBadge() {
  const el = document.getElementById('notif-badge-dot')
  if (el) {
    if (_unreadCount > 0) {
      el.style.display = 'flex'
      el.textContent = String(_unreadCount > 99 ? '99+' : _unreadCount)
    } else {
      el.style.display = 'none'
    }
  }
}

// --- 通知轮询（3 秒） ---
export async function pollOnce(studentId: string) {
  try {
    const res = await getNotifications(studentId)
    const notifs = res.data?.data?.notifications || []
    const newCount = res.data?.data?.new_count || 0

    for (const n of notifs) {
      showToast(n)
    }

    if (newCount > 0) {
      _unreadCount += newCount
      updateBadge()
    }
  } catch {
    // 静默失败
  }
}

// --- 公告轮询（10 秒） ---
async function pollAnnouncements(studentId: string) {
  try {
    const res = await getAnnouncements(studentId)
    const anns = res.data?.data?.announcements || []
    const newCount = res.data?.data?.new_count || 0

    for (const a of anns) {
      showToast({
        notif_type: "announcement",
        title: a.title || "新公告",
        content: a.content || "",
        time: a.time || "",
      })
    }

    if (newCount > 0) {
      _unreadCount += newCount
      updateBadge()
    }
  } catch {
    // 静默失败
  }
}

// --- 获取公告历史 ---
export async function getAnnouncementHistory(limit = 50, offset = 0) {
  try {
    const res = await axios.get('/api/announcements/history', { params: { limit, offset } })
    return res.data?.data || { announcements: [], total: 0 }
  } catch {
    return { announcements: [], total: 0 }
  }
}

export function startPolling(studentId: string) {
  stopPolling()
  pollTimer = window.setInterval(() => pollOnce(studentId), 3000)
  pollOnce(studentId)

  annPollTimer = window.setInterval(() => pollAnnouncements(studentId), 10000)
  pollAnnouncements(studentId)
}

export function stopPolling() {
  if (pollTimer !== null) {
    clearInterval(pollTimer)
    pollTimer = null
  }
  if (annPollTimer !== null) {
    clearInterval(annPollTimer)
    annPollTimer = null
  }
}
