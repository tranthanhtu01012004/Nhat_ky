import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAdminAuth } from "../../context/AdminAuthContext";

const API_URL = "http://127.0.0.1:8000";

export default function AdminUsersPage() {
  const { adminToken, loadingAdmin, logout } = useAdminAuth();
  const navigate = useNavigate();

  const [users, setUsers] = useState([]);
  const [savingUserId, setSavingUserId] = useState(null);
  const [deletingUserId, setDeletingUserId] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (loadingAdmin) return;
    if (!adminToken) {
      navigate("/admin/login");
      return;
    }
    fetchUsers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adminToken, loadingAdmin]);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/admin/users`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (!res.ok) {
        console.error("Fetch admin users failed", await res.text());
        return;
      }
      setUsers(await res.json());
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleUserChange = (id, field, value) => {
    setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, [field]: value } : u)));
  };

  const handleSaveUser = async (user) => {
    setSavingUserId(user.id);
    try {
      const payload = {
        full_name: user.full_name,
        avatar_url: user.avatar_url,
        is_blocked: !!user.is_blocked,
      };

      const res = await fetch(`${API_URL}/admin/users/${user.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        console.error("Update user failed", await res.text());
        alert("Cập nhật user thất bại");
        return;
      }

      const updated = await res.json();
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      alert("Cập nhật user thành công");
    } catch (err) {
      console.error(err);
      alert("Lỗi khi cập nhật user");
    } finally {
      setSavingUserId(null);
    }
  };

  const handleDeleteUser = async (user) => {
    if (!window.confirm(`Bạn có chắc muốn xóa user "${user.email}"?`)) return;

    setDeletingUserId(user.id);
    try {
      const res = await fetch(`${API_URL}/admin/users/${user.id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${adminToken}` },
      });

      if (!res.ok) {
        console.error("Delete user failed", await res.text());
        alert("Xóa user thất bại");
        return;
      }

      setUsers((prev) => prev.filter((u) => u.id !== user.id));
      alert("Đã xóa user khỏi hệ thống");
    } catch (err) {
      console.error(err);
      alert("Lỗi khi xóa user");
    } finally {
      setDeletingUserId(null);
    }
  };

  if (loadingAdmin) return null;
  if (!adminToken) return null;

  return (
    <div style={pageStyle}>
      <header style={topBarStyle}>
        <div>
          <div style={{ fontSize: 20, fontWeight: 800 }}>Admin · Người dùng</div>
          <div style={{ fontSize: 12, opacity: 0.75 }}>Quản lý tài khoản hệ thống</div>
        </div>

        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <button onClick={() => navigate("/admin")} style={pillBtn(false)}>
            ← Về Dashboard
          </button>
          <button onClick={fetchUsers} style={pillBtn(false)}>
            ↻ Tải lại
          </button>
          <button
            onClick={() => {
              logout();
              navigate("/admin/login");
            }}
            style={logoutBtnStyle}
          >
            Đăng xuất
          </button>
        </div>
      </header>

      <section style={panelStyle}>
        <div style={panelHeader}>
          <h2 style={{ margin: 0, fontSize: 18 }}>Danh sách người dùng</h2>
          <div style={{ fontSize: 12, opacity: 0.75 }}>
            Tổng: <b>{users.length}</b> {loading ? "· Đang tải..." : ""}
          </div>
        </div>

        <div style={tableHeaderUsers}>
          <span>Avatar</span>
          <span>Tên hiển thị</span>
          <span>Email</span>
          <span>Ngày tạo</span>
          <span>Trạng thái</span>
          <span>Hành động</span>
        </div>

        {users.map((u) => (
          <div key={u.id} style={tableRowUsers}>
            {/* Avatar */}
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              {u.avatar_url ? (
                <img
                  src={u.avatar_url}
                  alt={u.full_name}
                  style={{ width: 36, height: 36, borderRadius: 999, objectFit: "cover" }}
                />
              ) : (
                <div style={fallbackAvatar}>
                  {(u.full_name?.charAt(0) || u.email?.charAt(0) || "?").toUpperCase()}
                </div>
              )}
            </div>

            <input
              value={u.full_name || ""}
              onChange={(e) => handleUserChange(u.id, "full_name", e.target.value)}
              style={rowInputStyle}
              placeholder="Tên hiển thị"
            />

            <span style={{ fontSize: 13 }}>{u.email}</span>

            <span style={{ fontSize: 12, opacity: 0.8 }}>
              {u.created_at ? u.created_at.slice(0, 10) : "—"}
            </span>

            <select
              value={u.is_blocked ? "blocked" : "active"}
              onChange={(e) =>
                handleUserChange(u.id, "is_blocked", e.target.value === "blocked")
              }
              style={{ ...rowInputStyle, padding: "8px 10px" }}
            >
              <option value="active">Hoạt động</option>
              <option value="blocked">Bị khóa</option>
            </select>

            <div style={{ display: "flex", gap: 8 }}>
              <button
                type="button"
                onClick={() => handleSaveUser(u)}
                disabled={savingUserId === u.id}
                style={{
                  ...actionBtn("#22c55e"),
                  opacity: savingUserId === u.id ? 0.7 : 1,
                }}
              >
                {savingUserId === u.id ? "Đang lưu..." : "Lưu"}
              </button>

              <button
                type="button"
                onClick={() => handleDeleteUser(u)}
                disabled={deletingUserId === u.id}
                style={{
                  ...actionBtn("#ef4444"),
                  opacity: deletingUserId === u.id ? 0.7 : 1,
                }}
              >
                {deletingUserId === u.id ? "Đang xóa..." : "Xóa"}
              </button>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}

/* ===== styles ===== */
const pageStyle = {
  minHeight: "100vh",
  background: "#020617",
  color: "white",
  padding: 24,
};

const topBarStyle = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  marginBottom: 18,
  paddingBottom: 12,
  borderBottom: "1px solid rgba(148,163,184,0.25)",
};

const logoutBtnStyle = {
  padding: "8px 12px",
  borderRadius: 999,
  border: "none",
  background: "#ef4444",
  color: "white",
  cursor: "pointer",
  fontSize: 13,
  fontWeight: 700,
};

const pillBtn = () => ({
  padding: "8px 12px",
  borderRadius: 999,
  border: "1px solid rgba(148,163,184,0.35)",
  background: "rgba(15,23,42,0.9)",
  color: "white",
  cursor: "pointer",
  fontSize: 13,
  fontWeight: 700,
});

const panelStyle = {
  padding: 16,
  borderRadius: 16,
  background: "#020617",
  boxShadow: "0 10px 24px rgba(0,0,0,0.45)",
  border: "1px solid rgba(148,163,184,0.35)",
};

const panelHeader = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  marginBottom: 10,
};

const tableHeaderUsers = {
  display: "grid",
  gridTemplateColumns: "80px 1.2fr 1.6fr 0.8fr 150px 180px",
  fontSize: 13,
  padding: "10px 12px",
  borderBottom: "1px solid rgba(148,163,184,0.3)",
  opacity: 0.85,
};

const tableRowUsers = {
  display: "grid",
  gridTemplateColumns: "80px 1.2fr 1.6fr 0.8fr 150px 180px",
  padding: "10px 12px",
  borderBottom: "1px solid rgba(15,23,42,1)",
  alignItems: "center",
  gap: 10,
};

const rowInputStyle = {
  width: "100%",
  padding: "8px 10px",
  borderRadius: 10,
  border: "1px solid #1f2937",
  background: "#020617",
  color: "white",
  fontSize: 13,
};

const fallbackAvatar = {
  width: 36,
  height: 36,
  borderRadius: 999,
  background: "#1f2937",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontSize: 14,
  fontWeight: 800,
};

const actionBtn = (bg) => ({
  padding: "8px 12px",
  borderRadius: 999,
  border: "none",
  background: bg,
  color: "white",
  fontSize: 12,
  fontWeight: 800,
  cursor: "pointer",
});
