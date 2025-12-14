// src/pages/LoginPage.jsx
import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({ email: "", password: "" });
  const [errorMsg, setErrorMsg] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setLoading(true);

    try {
      await login(form.email, form.password);
      navigate("/");
    } catch (error) {
      console.error(error);

      // ✅ cố gắng lấy message detail từ backend
      let msg = "Đăng nhập thất bại. Kiểm tra email/mật khẩu.";

      // Trường hợp AuthContext throw response fetch (res)
      if (error?.json && typeof error.json === "function") {
        try {
          const data = await error.json();
          if (data?.detail) msg = data.detail;
        } catch (e) {}
      }

      // Trường hợp AuthContext throw { response: res }
      if (error?.response?.json && typeof error.response.json === "function") {
        try {
          const data = await error.response.json();
          if (data?.detail) msg = data.detail;
        } catch (e) {}
      }

      // Trường hợp AuthContext throw Error("...")
      if (typeof error?.message === "string" && error.message.trim()) {
        // nếu message đã chứa thông tin khóa thì ưu tiên
        if (error.message.toLowerCase().includes("khóa")) {
          msg = error.message;
        }
      }

      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "radial-gradient(circle at top, #1d4ed8, #020617)",
      }}
    >
      <form
        onSubmit={handleSubmit}
        style={{
          width: "100%",
          maxWidth: 380,
          background: "rgba(15,23,42,0.95)",
          padding: 24,
          borderRadius: 16,
          boxShadow: "0 25px 60px rgba(0,0,0,0.7)",
          display: "flex",
          flexDirection: "column",
          gap: 10,
          color: "#e5e7eb",
          border: "1px solid rgba(148,163,184,0.3)",
        }}
      >
        <h2 style={{ textAlign: "center", marginBottom: 4 }}>Đăng nhập</h2>
        <p style={{ textAlign: "center", fontSize: 13, color: "#9ca3af" }}>
          Ghi lại hành trình cảm xúc của bạn mỗi ngày ✨
        </p>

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
            border: "1px solid #374151",
            background: "#020617",
            color: "#e5e7eb",
          }}
        />

        <input
          type="password"
          name="password"
          placeholder="Mật khẩu"
          value={form.password}
          onChange={handleChange}
          required
          style={{
            padding: 8,
            borderRadius: 8,
            border: "1px solid #374151",
            background: "#020617",
            color: "#e5e7eb",
          }}
        />

        {errorMsg && (
          <div
            style={{
              color: "#fecaca",
              fontSize: 13,
              background: "rgba(239,68,68,0.12)",
              border: "1px solid rgba(239,68,68,0.35)",
              padding: "8px 10px",
              borderRadius: 10,
              lineHeight: 1.4,
            }}
          >
            {errorMsg}
            {errorMsg.toLowerCase().includes("bị khóa") && (
              <div style={{ marginTop: 6, opacity: 0.9 }}>
                Vui lòng liên hệ Admin để mở khóa tài khoản.
              </div>
            )}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          style={{
            marginTop: 4,
            padding: 8,
            borderRadius: 999,
            border: "none",
            background: "linear-gradient(to right, #22c55e, #16a34a)",
            color: "white",
            cursor: "pointer",
            fontWeight: 500,
            opacity: loading ? 0.8 : 1,
          }}
        >
          {loading ? "Đang đăng nhập..." : "Đăng nhập"}
        </button>

        <p style={{ fontSize: 13, marginTop: 10, textAlign: "center", color: "#9ca3af" }}>
          Chưa có tài khoản? <Link to="/register">Đăng ký</Link>
        </p>

        <div style={{ textAlign: "center", marginTop: 12 }}>
          <a
            href="/admin/login"
            style={{
              fontSize: 13,
              color: "#8b5cf6",
              textDecoration: "none",
              opacity: 0.9,
            }}
          >
            → Đăng nhập Admin
          </a>
        </div>
      </form>
    </div>
  );
}
