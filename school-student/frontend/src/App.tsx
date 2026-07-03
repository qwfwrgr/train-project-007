import { Routes, Route, Navigate } from 'react-router-dom'
import Layout from './components/Layout'
import Login from './pages/Login'
import Register from './pages/Register'
import Home from './pages/Home'
import Schedule from './pages/Schedule'
import Checkin from './pages/Checkin'
import Homework from './pages/Homework'
import HomeworkDetail from './pages/HomeworkDetail'
import Leave from './pages/Leave'
import Notifications from './pages/Notifications'
import Profile from './pages/Profile'
import OperationLogs from './pages/OperationLogs'
import AIAssistant from './pages/AIAssistant'

export default function App() {
  const isLoggedIn = !!localStorage.getItem('student_token')

  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route
        path="/"
        element={isLoggedIn ? <Layout /> : <Navigate to="/login" />}
      >
        <Route index element={<Home />} />
        <Route path="schedule" element={<Schedule />} />
        <Route path="checkin" element={<Checkin />} />
        <Route path="homework" element={<Homework />} />
        <Route path="homework/:id" element={<HomeworkDetail />} />
        <Route path="leave" element={<Leave />} />
        <Route path="notifications" element={<Notifications />} />
        <Route path="profile" element={<Profile />} />
        <Route path="logs" element={<OperationLogs />} />
        <Route path="ai" element={<AIAssistant />} />
      </Route>
    </Routes>
  )
}
