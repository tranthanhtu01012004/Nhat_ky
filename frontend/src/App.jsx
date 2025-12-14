// src/App.jsx
import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';

import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import JournalListPage from './pages/JournalListPage';
import DashboardPage from './pages/DashboardPage';
import ChatPage from './pages/ChatPage';
import ProfilePage from './pages/ProfilePage';
import AdminUsersPage from "./pages/admin/AdminUsersPage";
import AdminJournalsPage from "./pages/admin/AdminJournalsPage";
import AdminMoodsPage from "./pages/admin/AdminMoodsPage";
import AdminNotificationsPage from "./pages/admin/AdminNotificationsPage";
// 🆕 Admin
import AdminLoginPage from './pages/admin/AdminLoginPage';
import AdminDashboardPage from './pages/admin/AdminDashboardPage';

import { useAuth } from './context/AuthContext';

// --------- USER PRIVATE ROUTE ----------
function PrivateRoute({ children }) {
  const { token, loadingUser } = useAuth();
  if (loadingUser) return null;
  if (!token) return <Navigate to="/login" replace />;
  return children;
}

// --------- ADMIN PRIVATE ROUTE ----------
function AdminRoute({ children }) {
  const adminToken = localStorage.getItem('admin_token');
  if (!adminToken) return <Navigate to="/admin/login" replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      {/* ========= USER AUTH ========= */}
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

      {/* ========= USER APP ========= */}
      <Route
        path="/"
        element={
          <PrivateRoute>
            <JournalListPage />
          </PrivateRoute>
        }
      />

      <Route
        path="/dashboard"
        element={
          <PrivateRoute>
            <DashboardPage />
          </PrivateRoute>
        }
      />

      <Route
        path="/chat"
        element={
          <PrivateRoute>
            <ChatPage />
          </PrivateRoute>
        }
      />

      <Route
        path="/profile"
        element={
          <PrivateRoute>
            <ProfilePage />
          </PrivateRoute>
        }
      />

      {/* ========= ADMIN ========= */}
      {/* Trang login admin riêng */}
      <Route path="/admin/login" element={<AdminLoginPage />} />

      {/* Trang dashboard admin (cần admin_token) */}
      <Route
        path="/admin"
        element={
          <AdminRoute>
            <AdminDashboardPage />
          </AdminRoute>
        }
      />
      <Route path="/admin/users" element={<AdminUsersPage />} />
      <Route path="/admin/journals" element={<AdminJournalsPage />} />
      <Route path="/admin/moods" element={<AdminMoodsPage />} />
      <Route path="/admin/notifications" element={<AdminNotificationsPage />} />
      {/* fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
