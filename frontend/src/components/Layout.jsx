// src/components/Layout.jsx
import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [showCard, setShowCard] = useState(false);

  const isActive = (path) => location.pathname === path;

  const getAvatarUrl = () => {
    if (!user) return null;
    if (user.avatar_url) {
      if (user.avatar_url.startsWith('http')) return user.avatar_url;
      return `http://localhost:8000${user.avatar_url}`;
    }
    const name = encodeURIComponent(user.full_name || 'User');
    return `https://ui-avatars.com/api/?name=${name}&background=4f46e5&color=fff`;
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <header
        style={{
          padding: '10px 20px',
          background: 'linear-gradient(to right, #1d4ed8, #7c3aed)',
          color: 'white',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          position: 'relative',
          boxShadow: '0 4px 12px rgba(0,0,0,0.25)',
        }}
      >
        {/* LEFT: LOGO */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div
            style={{
              width: 32,
              height: 32,
              borderRadius: 999,
              background: 'rgba(255,255,255,0.15)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            📝
          </div>
          <div>
            <div style={{ fontWeight: 600 }}>Daily Journal</div>
            <div style={{ fontSize: 12, opacity: 0.8 }}>
              Ghi lại từng khoảnh khắc mỗi ngày
            </div>
          </div>
        </div>

        {/* RIGHT: MENU + USER */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <nav style={{ display: 'flex', gap: '8px', fontSize: 14 }}>
            <Link to="/" style={navStyle(isActive('/'))}>
              Nhật ký
            </Link>
            <Link to="/dashboard" style={navStyle(isActive('/dashboard'))}>
              Thống kê
            </Link>
            <Link to="/chat" style={navStyle(isActive('/chat'))}>
              💬 Chat
            </Link>
            <Link to="/profile" style={navStyle(isActive('/profile'))}>
              👤 Cá nhân
            </Link>
          </nav>

          {/* USER AREA → hover hiện card, click chuyển /profile */}
          {user && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                cursor: 'pointer',
              }}
              onMouseEnter={() => setShowCard(true)}
              onMouseLeave={() => setShowCard(false)}
              onClick={() => navigate('/profile')} // 👈 CLICK = VÀO HỒ SƠ
            >
              <img
                src={getAvatarUrl()}
                alt="avatar"
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: '50%',
                  border: '2px solid rgba(255,255,255,0.7)',
                  objectFit: 'cover',
                }}
              />

              <div style={{ textAlign: 'right', fontSize: 13 }}>
                <div>
                  Xin chào,&nbsp;
                  <b>{user.full_name}</b>
                </div>
                <div style={{ opacity: 0.8, fontSize: 12 }}>{user.email}</div>
              </div>

              {/* HOVER CARD */}
              {showCard && (
                <div
                  style={{
                    position: 'absolute',
                    top: 65,
                    right: 20,
                    width: 260,
                    padding: 16,
                    borderRadius: 12,
                    background: '#0f172a',
                    border: '1px solid rgba(255,255,255,0.2)',
                    boxShadow: '0px 8px 20px rgba(0,0,0,0.4)',
                    zIndex: 999,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <img
                      src={getAvatarUrl()}
                      alt="avatar"
                      style={{
                        width: 60,
                        height: 60,
                        borderRadius: '50%',
                        objectFit: 'cover',
                        border: '2px solid #6366f1',
                      }}
                    />
                    <div>
                      <div style={{ fontWeight: 700 }}>{user.full_name}</div>
                      <div style={{ fontSize: 12, opacity: 0.8 }}>{user.email}</div>
                    </div>
                  </div>

                  <div
                    style={{
                      marginTop: 10,
                      fontSize: 13,
                      opacity: 0.9,
                      background: '#1e293b',
                      padding: 10,
                      borderRadius: 8,
                      whiteSpace: 'pre-wrap',
                    }}
                  >
                    {user.bio || 'Chưa có giới thiệu'}
                  </div>

                  {/* <Link
                    to="/profile"
                    style={{
                      marginTop: 10,
                      display: 'block',
                      padding: '8px 10px',
                      textAlign: 'center',
                      borderRadius: 8,
                      background: '#4f46e5',
                      textDecoration: 'none',
                      color: 'white',
                      fontSize: 14,
                    }}
                    onClick={(e) => {
                      e.stopPropagation(); // tránh trùng onClick wrapper
                    }}
                  >
                    Xem hồ sơ
                  </Link> */}
                </div>
              )}
            </div>
          )}

          <button
            onClick={logout}
            style={{
              padding: '6px 12px',
              borderRadius: 999,
              border: 'none',
              background: 'white',
              color: '#1d4ed8',
              cursor: 'pointer',
              fontWeight: 500,
            }}
          >
            Đăng xuất
          </button>
        </div>
      </header>

      <main style={{ flex: 1, padding: '20px', maxWidth: 1100, margin: '0 auto' }}>
        {children}
      </main>

      <footer
        style={{
          textAlign: 'center',
          fontSize: 12,
          padding: '10px',
          color: '#9ca3af',
        }}
      >
        Daily Journal Premium • Mini Project Python + MongoDB + React
      </footer>
    </div>
  );
}

const navStyle = (active) => ({
  padding: '6px 12px',
  borderRadius: 999,
  background: active ? 'rgba(255,255,255,0.25)' : 'transparent',
  color: 'white',
  textDecoration: 'none',
});
