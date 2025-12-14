import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ full_name: '', email: '', password: '' });
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setLoading(true);
    try {
      await register(form);
      setSuccessMsg('Đăng ký thành công! Mời bạn đăng nhập.');
      setTimeout(() => navigate('/login'), 1000);
    } catch (error) {
      console.error(error);
      setErrorMsg('Đăng ký thất bại. Email có thể đã tồn tại.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'radial-gradient(circle at top, #6366f1, #020617)'
      }}
    >
      <form
        onSubmit={handleSubmit}
        style={{
          width: '100%',
          maxWidth: 380,
          background: 'rgba(15,23,42,0.95)',
          padding: 24,
          borderRadius: 16,
          boxShadow: '0 25px 60px rgba(0,0,0,0.7)',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
          color: '#e5e7eb',
          border: '1px solid rgba(148,163,184,0.3)'
        }}
      >
        <h2 style={{ textAlign: 'center', marginBottom: 4 }}>Đăng ký</h2>
        <p style={{ textAlign: 'center', fontSize: 13, color: '#9ca3af' }}>
          Tạo tài khoản để bắt đầu viết nhật ký ✍️
        </p>
        <input
          type="text"
          name="full_name"
          placeholder="Họ tên"
          value={form.full_name}
          onChange={handleChange}
          required
          style={{
            padding: 8,
            borderRadius: 8,
            border: '1px solid #374151',
            background: '#020617',
            color: '#e5e7eb'
          }}
        />
        <input
          type="email"
          name="email"
          placeholder="Email"
          value={form.email}
          onChange={handleChange}
          required
          style={{
            padding: 8,
            borderRadius: 8,
            border: '1px solid #374151',
            background: '#020617',
            color: '#e5e7eb'
          }}
        />
        <input
          type="password"
          name="password"
          placeholder="Mật khẩu (>= 6 ký tự)"
          value={form.password}
          onChange={handleChange}
          required
          minLength={6}
          style={{
            padding: 8,
            borderRadius: 8,
            border: '1px solid #374151',
            background: '#020617',
            color: '#e5e7eb'
          }}
        />
        {errorMsg && <div style={{ color: '#fca5a5', fontSize: 13 }}>{errorMsg}</div>}
        {successMsg && <div style={{ color: '#bbf7d0', fontSize: 13 }}>{successMsg}</div>}
        <button
          type="submit"
          disabled={loading}
          style={{
            marginTop: 4,
            padding: 8,
            borderRadius: 999,
            border: 'none',
            background: 'linear-gradient(to right, #22c55e, #16a34a)',
            color: 'white',
            cursor: 'pointer',
            fontWeight: 500
          }}
        >
          {loading ? 'Đang đăng ký...' : 'Đăng ký'}
        </button>
        <p style={{ fontSize: 13, marginTop: 10, textAlign: 'center', color: '#9ca3af' }}>
          Đã có tài khoản? <Link to="/login">Đăng nhập</Link>
        </p>
      </form>
    </div>
  );
}
