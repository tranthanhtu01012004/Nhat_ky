// src/pages/admin/AdminLoginPage.jsx
import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAdminAuth } from "../../context/AdminAuthContext";

const API_URL = "http://127.0.0.1:8000";

export default function AdminLoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { login } = useAdminAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(`${API_URL}/admin/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      if (!res.ok) {
        alert("Sai tài khoản hoặc mật khẩu admin");
        return;
      }

      const data = await res.json();
      login(data.access_token);
      navigate("/admin");
    } catch (err) {
      console.error(err);
      alert("Lỗi kết nối server");
    }
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background:
          "radial-gradient(circle at top, #1d4ed8 0, #020617 55%, #020617 100%)",
        color: "white",
      }}
    >
      <div
        style={{
          width: 420,
          maxWidth: "90vw",
          padding: 32,
          borderRadius: 24,
          background: "rgba(15,23,42,0.98)",
          boxShadow: "0 25px 60px rgba(0,0,0,0.6)",
          border: "1px solid rgba(148,163,184,0.4)",
        }}
      >
        <h1 style={{ fontSize: 24, fontWeight: 700, marginBottom: 8 }}>
          Đăng nhập Admin
        </h1>
        <p style={{ fontSize: 13, opacity: 0.8, marginBottom: 20 }}>
          Khu vực quản trị hệ thống Daily Journal.
        </p>

        <form
          onSubmit={handleSubmit}
          style={{ display: "flex", flexDirection: "column", gap: 12 }}
        >
          <div>
            <label style={{ fontSize: 13, marginBottom: 4, display: "block" }}>
              Email admin
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              style={inputStyle}
              placeholder="admin@example.com"
            />
          </div>

          <div>
            <label style={{ fontSize: 13, marginBottom: 4, display: "block" }}>
              Mật khẩu
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              style={inputStyle}
              placeholder="••••••••"
            />
          </div>

          {/* Nút đăng nhập admin */}
          <button
            type="submit"
            style={{
              marginTop: 8,
              padding: "10px 16px",
              borderRadius: 999,
              border: "none",
              background: "linear-gradient(135deg, #22c55e, #16a34a)",
              color: "white",
              fontWeight: 600,
              fontSize: 14,
              cursor: "pointer",
            }}
          >
            Đăng nhập Admin
          </button>

          {/* 👉 Nút quay lại đăng nhập user */}
          <button
            type="button"
            onClick={() => navigate("/login")}
            style={{
              marginTop: 6,
              padding: "10px 16px",
              borderRadius: 999,
              border: "1px solid rgba(255,255,255,0.3)",
              background: "transparent",
              color: "white",
              fontSize: 14,
              cursor: "pointer",
            }}
          >
            ← Quay lại trang đăng nhập người dùng
          </button>
        </form>
      </div>
    </div>
  );
}

const inputStyle = {
  width: "100%",
  padding: "8px 10px",
  borderRadius: 10,
  border: "1px solid #1f2937",
  background: "#020617",
  color: "white",
  fontSize: 14,
};
