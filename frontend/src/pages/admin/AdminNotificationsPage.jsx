// src/pages/admin/AdminNotificationsPage.jsx
import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAdminAuth } from "../../context/AdminAuthContext";

const API_URL = "http://127.0.0.1:8000";

export default function AdminNotificationsPage() {
  const { adminToken, loadingAdmin } = useAdminAuth();
  const navigate = useNavigate();

  const [items, setItems] = useState([]);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [loading, setLoading] = useState(false);

  const unreadCount = useMemo(
    () => items.filter((x) => !x.is_read).length,
    [items]
  );

  useEffect(() => {
    if (loadingAdmin) return;
    if (!adminToken) {
      navigate("/admin/login");
      return;
    }
  }, [adminToken, loadingAdmin, navigate]);

  const fetchList = async () => {
    if (!adminToken) return;
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (unreadOnly) qs.set("unread_only", "true");
      qs.set("limit", "100");

      const res = await fetch(
        `${API_URL}/admin/notifications?${qs.toString()}`,
        { headers: { Authorization: `Bearer ${adminToken}` } }
      );

      if (!res.ok) {
        console.error("Fetch notifications failed", await res.text());
        return;
      }

      setItems(await res.json());
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchList();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adminToken, unreadOnly]);

  const markOneRead = async (id, is_read = true) => {
    try {
      const res = await fetch(`${API_URL}/admin/notifications/${id}/read`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ is_read }),
      });

      if (!res.ok) {
        console.error("mark read failed", await res.text());
        return;
      }

      setItems((prev) =>
        prev.map((x) => (x.id === id ? { ...x, is_read } : x))
      );
    } catch (e) {
      console.error(e);
    }
  };

  const markAllRead = async () => {
    try {
      const res = await fetch(`${API_URL}/admin/notifications/read-all`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${adminToken}` },
      });

      if (!res.ok) {
        console.error("mark all read failed", await res.text());
        return;
      }

      setItems((prev) => prev.map((x) => ({ ...x, is_read: true })));
    } catch (e) {
      console.error(e);
    }
  };

  const deleteOne = async (id) => {
    try {
      const res = await fetch(`${API_URL}/admin/notifications/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${adminToken}` },
      });

      if (!res.ok) {
        console.error("delete failed", await res.text());
        return;
      }

      setItems((prev) => prev.filter((x) => x.id !== id));
    } catch (e) {
      console.error(e);
    }
  };

  // ✅ THÊM HÀM NÀY (BẠN ĐANG THIẾU)
  // Mở khóa user -> xóa notification luôn
  const unlockUserFromNotify = async (userId, notifId) => {
    if (!userId) {
      alert("Không tìm thấy user_id trong meta.user_id");
      return;
    }

    try {
      // 1) mở khóa user
      const res = await fetch(`${API_URL}/admin/users/${userId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ is_blocked: false }),
      });

      if (!res.ok) {
        console.error("unlock failed", await res.text());
        alert("Mở khóa thất bại. Xem console.");
        return;
      }

      // 2) xóa notification sau khi mở khóa
      if (notifId) {
        const del = await fetch(`${API_URL}/admin/notifications/${notifId}`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${adminToken}` },
        });

        if (!del.ok) {
          console.error("delete notify after unlock failed", await del.text());
          alert("Đã mở khóa nhưng xóa thông báo thất bại. Xem console.");
          // vẫn remove UI cho đỡ vướng
        }

        setItems((prev) => prev.filter((x) => x.id !== notifId));
      }

      alert("✅ Đã mở khóa & xóa thông báo!");
    } catch (e) {
      console.error(e);
      alert("Lỗi mở khóa. Xem console.");
    }
  };

  if (loadingAdmin) return null;
  if (!adminToken) return null;

  return (
    <div style={pageStyle}>
      <div style={headRow}>
        <div>
          <button onClick={() => navigate("/admin")} style={backBtn}>
            ← Quay về Dashboard
          </button>

          <div style={{ fontSize: 20, fontWeight: 900 }}>Notifications</div>

          <div style={{ fontSize: 12, opacity: 0.75 }}>
            Tổng: {items.length} · Chưa đọc: {unreadCount}
          </div>
        </div>

        <div style={{ display: "flex", gap: 10 }}>
          <button
            style={pillBtn(unreadOnly)}
            onClick={() => setUnreadOnly((v) => !v)}
          >
            {unreadOnly ? "Đang lọc: Chưa đọc" : "Lọc: Chưa đọc"}
          </button>

          <button style={btn} onClick={fetchList}>
            Refresh
          </button>

          <button style={btnPrimary} onClick={markAllRead}>
            Đánh dấu tất cả đã đọc
          </button>
        </div>
      </div>

      <div style={panelStyle}>
        {loading ? (
          <div style={{ opacity: 0.8 }}>Đang tải…</div>
        ) : items.length === 0 ? (
          <div style={{ opacity: 0.8 }}>Chưa có thông báo.</div>
        ) : (
          items.map((n) => (
            <div key={n.id} style={itemRow(n.is_read)}>
              <div style={{ flex: 1 }}>
                <div style={itemTitle}>
                  {!n.is_read && <span style={dot} />}
                  <span style={{ fontWeight: 900 }}>{n.title}</span>
                  <span style={{ opacity: 0.7, fontSize: 12 }}>
                    {n.created_at ? ` · ${n.created_at}` : ""}
                  </span>
                </div>

                <div style={{ fontSize: 13, opacity: 0.9, lineHeight: 1.4 }}>
                  {n.message}
                </div>

                {n?.meta?.email && (
                  <div style={{ fontSize: 12, opacity: 0.75, marginTop: 6 }}>
                    Email: {n.meta.email}
                  </div>
                )}
              </div>

              <div style={{ display: "flex", gap: 8 }}>
                {/* ✅ MỞ KHÓA NGAY TẠI THÔNG BÁO */}
                {n.type === "blocked_login" && n?.meta?.user_id && (
                  <button
                    style={btnPrimary}
                    onClick={() => unlockUserFromNotify(n.meta.user_id, n.id)}
                  >
                    Mở khóa
                  </button>
                )}

                {!n.is_read ? (
                  <button style={btn} onClick={() => markOneRead(n.id, true)}>
                    Đã đọc
                  </button>
                ) : (
                  <button style={btn} onClick={() => markOneRead(n.id, false)}>
                    Chưa đọc
                  </button>
                )}

                <button style={btnDanger} onClick={() => deleteOne(n.id)}>
                  Xóa
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

/* ===================== STYLES ===================== */

const pageStyle = {
  minHeight: "100vh",
  background: "#020617",
  color: "white",
  padding: 24,
};

const headRow = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  marginBottom: 14,
};

const panelStyle = {
  padding: 16,
  borderRadius: 16,
  background: "#020617",
  boxShadow: "0 10px 24px rgba(0,0,0,0.45)",
  border: "1px solid rgba(148,163,184,0.35)",
};

const itemRow = (isRead) => ({
  display: "flex",
  gap: 14,
  padding: 14,
  borderRadius: 14,
  border: "1px solid rgba(148,163,184,0.22)",
  background: isRead ? "rgba(15,23,42,0.35)" : "rgba(59,130,246,0.08)",
  marginBottom: 10,
});

const itemTitle = {
  display: "flex",
  alignItems: "center",
  gap: 8,
  marginBottom: 6,
};

const dot = {
  width: 8,
  height: 8,
  borderRadius: 999,
  background: "#38bdf8",
  display: "inline-block",
};

const btn = {
  padding: "8px 10px",
  borderRadius: 10,
  border: "1px solid rgba(148,163,184,0.35)",
  background: "rgba(15,23,42,0.9)",
  color: "white",
  cursor: "pointer",
  fontWeight: 800,
  fontSize: 12,
};

const btnPrimary = {
  ...btn,
  background: "rgba(59,130,246,0.20)",
};

const btnDanger = {
  ...btn,
  background: "rgba(239,68,68,0.18)",
  border: "1px solid rgba(239,68,68,0.35)",
};

const pillBtn = (active) => ({
  ...btn,
  borderRadius: 999,
  background: active ? "rgba(59,130,246,0.25)" : "rgba(15,23,42,0.9)",
});

const backBtn = {
  marginBottom: 6,
  padding: "6px 10px",
  borderRadius: 999,
  border: "1px solid rgba(148,163,184,0.35)",
  background: "rgba(15,23,42,0.9)",
  color: "white",
  cursor: "pointer",
  fontSize: 12,
  fontWeight: 700,
};
