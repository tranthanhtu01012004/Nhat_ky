// src/pages/ProfilePage.jsx
import React, { useEffect, useState } from 'react';
import Layout from '../components/Layout';
import { useAuth } from '../context/AuthContext';

const API_URL = 'http://localhost:8000';

export default function ProfilePage() {
  const { token, user, setUser } = useAuth(); // nếu context chưa có setUser thì nó sẽ là undefined

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    bio: '',
    avatar_url: '',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  // ========= Helper avatar preview =========
  const avatarPreview =
    form.avatar_url && form.avatar_url.trim()
      ? form.avatar_url
      : `https://ui-avatars.com/api/?name=${encodeURIComponent(
          form.full_name || form.email || 'User'
        )}&background=4f46e5&color=fff&size=128`;

  // ========= Load /auth/me =========
  useEffect(() => {
    if (!token) return;

    const fetchMe = async () => {
      setLoading(true);
      try {
        const res = await fetch(`${API_URL}/auth/me`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
        if (!res.ok) {
          console.error('Fetch /auth/me failed', await res.text());
          return;
        }
        const data = await res.json();
        setForm({
          full_name: data.full_name || '',
          email: data.email || '',
          bio: data.bio || '',
          avatar_url: data.avatar_url || '',
        });
      } catch (err) {
        console.error('Error fetch profile', err);
      } finally {
        setLoading(false);
      }
    };

    fetchMe();
  }, [token]);

  // ========= Handle change =========
  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  // ========= Submit PUT /auth/me =========
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!token) return;

    setSaving(true);
    setMessage('');
    try {
      const res = await fetch(`${API_URL}/auth/me`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          full_name: form.full_name,
          bio: form.bio,
          avatar_url: form.avatar_url,
        }),
      });

      if (!res.ok) {
        console.error('Update profile failed', await res.text());
        setMessage('Cập nhật thất bại, vui lòng thử lại.');
        return;
      }

      const data = await res.json();
      setMessage('Cập nhật thông tin thành công 🎉');

      // cập nhật lại header nếu AuthContext có setUser
      if (setUser) {
        setUser((prev) => ({
          ...prev,
          full_name: data.full_name || form.full_name,
          bio: data.bio ?? form.bio,
          avatar_url: data.avatar_url ?? form.avatar_url,
        }));
      }
    } catch (err) {
      console.error('Error update profile', err);
      setMessage('Có lỗi xảy ra, vui lòng thử lại.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Layout>
      <h1 style={{ fontSize: 24, fontWeight: 700, marginBottom: 8 }}>
        Cập nhật thông tin cá nhân
      </h1>
      <p style={{ fontSize: 13, opacity: 0.8, marginBottom: 16 }}>
        Thay đổi tên hiển thị, ảnh đại diện và đôi lời giới thiệu về bạn.
      </p>

      {loading ? (
        <p style={{ fontSize: 13 }}>Đang tải thông tin...</p>
      ) : (
        <div
          style={{
            display: 'flex',
            gap: 24,
            alignItems: 'flex-start',
            flexWrap: 'wrap',
          }}
        >
          {/* Khối avatar preview bên trái */}
          <div
            style={{
              padding: 16,
              borderRadius: 16,
              background: '#020617',
              boxShadow: '0 10px 24px rgba(0,0,0,0.45)',
              border: '1px solid rgba(148,163,184,0.35)',
              textAlign: 'center',
              minWidth: 200,
            }}
          >
            <div
              style={{
                width: 96,
                height: 96,
                borderRadius: '999px',
                margin: '0 auto 12px',
                overflow: 'hidden',
                border: '2px solid rgba(129,140,248,0.8)',
                background: '#111827',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {/* Avatar image / fallback UI Avatars */}
              <img
                src={avatarPreview}
                alt="Avatar"
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                onError={(e) => {
                  // nếu link avatar sai -> fallback text
                  e.target.onerror = null;
                  e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(
                    form.full_name || form.email || 'User'
                  )}&background=4f46e5&color=fff&size=128`;
                }}
              />
            </div>
            <div
              style={{
                fontSize: 14,
                fontWeight: 600,
                marginBottom: 4,
              }}
            >
              {form.full_name || user?.full_name || 'Người dùng'}
            </div>
            <div style={{ fontSize: 12, opacity: 0.7 }}>{form.email}</div>
            {form.bio && (
              <div
                style={{
                  fontSize: 12,
                  opacity: 0.8,
                  marginTop: 8,
                  whiteSpace: 'pre-line',
                }}
              >
                {form.bio}
              </div>
            )}
          </div>

          {/* Form chỉnh sửa bên phải */}
          <form
            onSubmit={handleSubmit}
            style={{
              flex: 1,
              minWidth: 320,
              maxWidth: 480,
              padding: 16,
              borderRadius: 16,
              background: '#020617',
              boxShadow: '0 10px 24px rgba(0,0,0,0.45)',
              border: '1px solid rgba(148,163,184,0.35)',
            }}
          >
            <div style={{ marginBottom: 12 }}>
              <label style={{ display: 'block', fontSize: 13, marginBottom: 4 }}>
                Họ và tên
              </label>
              <input
                type="text"
                name="full_name"
                value={form.full_name}
                onChange={handleChange}
                required
                style={{
                  width: '100%',
                  padding: '8px 10px',
                  borderRadius: 8,
                  border: '1px solid #4b5563',
                  background: '#020617',
                  color: 'white',
                  fontSize: 14,
                }}
              />
            </div>

            <div style={{ marginBottom: 12 }}>
              <label style={{ display: 'block', fontSize: 13, marginBottom: 4 }}>
                Email (không thể thay đổi)
              </label>
              <input
                type="email"
                name="email"
                value={form.email}
                disabled
                style={{
                  width: '100%',
                  padding: '8px 10px',
                  borderRadius: 8,
                  border: '1px solid #4b5563',
                  background: '#111827',
                  color: '#9ca3af',
                  fontSize: 14,
                }}
              />
            </div>

            <div style={{ marginBottom: 12 }}>
              <label style={{ display: 'block', fontSize: 13, marginBottom: 4 }}>
                Link ảnh đại diện (avatar URL)
              </label>
              <input
                type="text"
                name="avatar_url"
                value={form.avatar_url}
                onChange={handleChange}
                placeholder="Dán link ảnh (vd: https://...)"
                style={{
                  width: '100%',
                  padding: '8px 10px',
                  borderRadius: 8,
                  border: '1px solid #4b5563',
                  background: '#020617',
                  color: 'white',
                  fontSize: 14,
                }}
              />
              <div
                style={{
                  fontSize: 11,
                  opacity: 0.7,
                  marginTop: 4,
                }}
              >
                Sau này mình có thể nâng cấp thành upload ảnh trực tiếp. Tạm thời bạn
                dùng link ảnh nhé.
              </div>
            </div>

            <div style={{ marginBottom: 16 }}>
              <label style={{ display: 'block', fontSize: 13, marginBottom: 4 }}>
                Giới thiệu ngắn
              </label>
              <textarea
                name="bio"
                value={form.bio}
                onChange={handleChange}
                rows={4}
                placeholder="Ví dụ: Mình hay viết nhật ký vào buổi tối, thích cà phê và âm nhạc nhẹ..."
                style={{
                  width: '100%',
                  padding: '8px 10px',
                  borderRadius: 8,
                  border: '1px solid #4b5563',
                  background: '#020617',
                  color: 'white',
                  fontSize: 14,
                  resize: 'vertical',
                }}
              />
            </div>

            {message && (
              <div
                style={{
                  marginBottom: 10,
                  fontSize: 13,
                  color: message.includes('thành công') ? '#4ade80' : '#fecaca',
                }}
              >
                {message}
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              style={{
                padding: '8px 16px',
                borderRadius: 999,
                border: 'none',
                background: 'linear-gradient(135deg, #4f46e5, #8b5cf6)',
                color: 'white',
                fontWeight: 600,
                fontSize: 14,
                cursor: saving ? 'default' : 'pointer',
                opacity: saving ? 0.7 : 1,
              }}
            >
              {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
            </button>
          </form>
        </div>
      )}
    </Layout>
  );
}
