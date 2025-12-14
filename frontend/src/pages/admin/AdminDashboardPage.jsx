// src/pages/admin/AdminDashboardPage.jsx
import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAdminAuth } from "../../context/AdminAuthContext";

const API_URL = "http://127.0.0.1:8000";

export default function AdminDashboardPage() {
  const { adminToken, loadingAdmin, logout } = useAdminAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [stats, setStats] = useState(null);

  // ✅ WS toast state
  const [notify, setNotify] = useState(null);
  const [notifyOpen, setNotifyOpen] = useState(false);

  // ✅ Notifications Bell state
  const [unread, setUnread] = useState(0);
  const [showDrop, setShowDrop] = useState(false);
  const [latest, setLatest] = useState([]);

  const totalUsers = stats?.total_users ?? 0;
  const totalJournals = stats?.total_journals ?? 0;
  const last7 = stats?.last_7_days_journals ?? 0;

  const moodList = useMemo(() => stats?.mood_stats || [], [stats]);
  const isPathActive = (path) => location.pathname === path;

  // =========================
  // API: unread count
  // =========================
  const fetchUnreadCount = async () => {
    try {
      const res = await fetch(`${API_URL}/admin/notifications/unread-count`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      setUnread(data?.unread ?? 0);
    } catch (e) {
      console.log(e);
    }
  };

  // =========================
  // API: latest preview
  // =========================
  const fetchLatest = async () => {
    try {
      const res = await fetch(`${API_URL}/admin/notifications?limit=5`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (!res.ok) return;
      setLatest(await res.json());
    } catch (e) {
      console.log(e);
    }
  };

  // =========================
  // API: mark all read
  // =========================
  const markAllRead = async () => {
    try {
      const res = await fetch(`${API_URL}/admin/notifications/read-all`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (!res.ok) return;
      setUnread(0);
      fetchLatest();
    } catch (e) {
      console.log(e);
    }
  };

  // =========================
  // FETCH OVERVIEW (+ unread + latest)
  // =========================
  useEffect(() => {
    if (loadingAdmin) return;
    if (!adminToken) {
      navigate("/admin/login");
      return;
    }

    const fetchOverview = async () => {
      try {
        const res = await fetch(`${API_URL}/admin/overview`, {
          headers: { Authorization: `Bearer ${adminToken}` },
        });
        if (!res.ok) {
          console.error("Fetch admin overview failed", await res.text());
          return;
        }
        setStats(await res.json());

        // ✅ load bell data too
        fetchUnreadCount();
        fetchLatest();
      } catch (err) {
        console.error(err);
      }
    };

    fetchOverview();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adminToken, loadingAdmin, navigate]);

  // =========================
  // ✅ ADMIN NOTIFY WS
  // =========================
  useEffect(() => {
    if (loadingAdmin) return;
    if (!adminToken) return;

    const wsUrl = `${API_URL.replace("http", "ws")}/ws/admin/notify?token=${adminToken}`;
    const ws = new WebSocket(wsUrl);

    ws.onopen = () => console.log("✅ Admin WS connected");
    ws.onclose = () => console.log("⚠️ Admin WS closed");
    ws.onerror = (e) => console.log("❌ Admin WS error", e);

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);

        // ✅ toast
        setNotify(data);
        setNotifyOpen(true);
        setTimeout(() => setNotifyOpen(false), 6000);

        // ✅ increase badge + refresh preview
        setUnread((u) => u + 1);
        fetchLatest();
      } catch (err) {
        console.log("WS message parse error", err, event.data);
      }
    };

    return () => ws.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adminToken, loadingAdmin]);

  // ✅ close dropdown when click outside
  useEffect(() => {
    if (!showDrop) return;
    const onDocClick = (e) => {
      // click outside dropdown -> close
      const el = e.target;
      if (!el.closest?.("[data-bell-wrap='1']")) setShowDrop(false);
    };
    document.addEventListener("click", onDocClick);
    return () => document.removeEventListener("click", onDocClick);
  }, [showDrop]);

  if (loadingAdmin) return null;
  if (!adminToken) return null;

  return (
    <div style={pageStyle}>
      {/* TOP BAR */}
      <header style={topBarStyle}>
        <div>
          <div style={{ fontSize: 20, fontWeight: 800 }}>AdminDashboard</div>
          <div style={{ fontSize: 12, opacity: 0.75 }}>
            Daily Journal · quản trị hệ thống
          </div>
        </div>

        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          {/* Tabs -> route */}
          <button
            onClick={() => navigate("/admin")}
            style={pillBtn(isPathActive("/admin"))}
          >
            Dashboard
          </button>
          <button
            onClick={() => navigate("/admin/users")}
            style={pillBtn(isPathActive("/admin/users"))}
          >
            Người dùng
          </button>
          <button
            onClick={() => navigate("/admin/journals")}
            style={pillBtn(isPathActive("/admin/journals"))}
          >
            Nhật ký
          </button>
          <button
            onClick={() => navigate("/admin/moods")}
            style={pillBtn(isPathActive("/admin/moods"))}
          >
            Mood
          </button>

          {/* ✅ Bell + Badge + Dropdown */}
          <div style={{ position: "relative" }} data-bell-wrap="1">
            <button
              onClick={(e) => {
                e.stopPropagation();
                setShowDrop((v) => !v);
                fetchLatest();
                fetchUnreadCount();
              }}
              style={bellBtn}
              title="Notifications"
            >
              <BellIcon />
              {unread > 0 && (
                <span style={badge}>{unread > 99 ? "99+" : unread}</span>
              )}
            </button>

            {showDrop && (
              <div style={dropPanel} onClick={(e) => e.stopPropagation()}>
                <div style={dropHead}>
                  <div style={{ fontWeight: 900 }}>Thông báo</div>
                  <button
                    style={dropLink}
                    onClick={() => {
                      setShowDrop(false);
                      navigate("/admin/notifications");
                    }}
                  >
                    Xem tất cả →
                  </button>
                </div>

                {latest.length === 0 ? (
                  <div style={{ opacity: 0.8, fontSize: 13 }}>
                    Chưa có thông báo.
                  </div>
                ) : (
                  latest.map((n) => (
                    <div key={n.id} style={dropItem(n.is_read)}>
                      <div style={{ fontWeight: 800, fontSize: 13 }}>
                        {n.title}
                        {!n.is_read && <span style={miniDot} />}
                      </div>
                      <div
                        style={{
                          fontSize: 12,
                          opacity: 0.85,
                          marginTop: 2,
                          lineHeight: 1.35,
                        }}
                      >
                        {n.message}
                      </div>
                      {n?.meta?.email && (
                        <div style={{ fontSize: 12, opacity: 0.7, marginTop: 4 }}>
                          Email: {n.meta.email}
                        </div>
                      )}
                    </div>
                  ))
                )}

                <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                  <button
                    style={dropBtn}
                    onClick={async () => {
                      await markAllRead();
                    }}
                  >
                    Đánh dấu tất cả đã đọc
                  </button>

                  <button
                    style={dropBtnGhost}
                    onClick={() => {
                      setShowDrop(false);
                      navigate("/admin/notifications");
                    }}
                  >
                    Quản lý
                  </button>
                </div>
              </div>
            )}
          </div>

          <button
            onClick={() => {
              logout();
              navigate("/admin/login");
            }}
            style={logoutBtn}
          >
            Đăng xuất
          </button>
        </div>
      </header>

      {/* DASHBOARD CARDS */}
      <section style={grid3}>
        <DashCard
          title="Tổng số người dùng"
          value={totalUsers}
          desc="Tài khoản đang tồn tại"
          buttonText="Xem Người Dùng"
          onClick={() => navigate("/admin/users")}
        />
        <DashCard
          title="Tổng số nhật ký"
          value={totalJournals}
          desc="Tổng bài viết hệ thống"
          buttonText="Xem Nhật Ký"
          onClick={() => navigate("/admin/journals")}
        />
        <DashCard
          title="Nhật ký 7 ngày gần nhất"
          value={last7}
          desc="Số bài viết mới"
          buttonText="Xem Mood"
          onClick={() => navigate("/admin/moods")}
        />
      </section>

      {/* QUICK MOOD PREVIEW */}
      <section style={{ ...panelStyle, marginTop: 16, maxWidth: 720 }}>
        <div style={panelHeader}>
          <h2 style={{ margin: 0, fontSize: 18 }}>Mood (tóm tắt)</h2>
          <button
            type="button"
            onClick={() => navigate("/admin/moods")}
            style={ghostBtn}
          >
            Xem chi tiết →
          </button>
        </div>

        {!moodList || moodList.length === 0 ? (
          <p style={{ fontSize: 13, opacity: 0.8 }}>Chưa có đủ dữ liệu mood.</p>
        ) : (
          moodList.slice(0, 6).map((m) => {
            const percent = totalJournals
              ? Math.round((m.count / totalJournals) * 100)
              : 0;
            return (
              <div key={m.mood} style={{ marginBottom: 10 }}>
                <div style={moodRow}>
                  <span>{m.mood}</span>
                  <span>
                    {m.count} ({percent}%)
                  </span>
                </div>
                <div style={barTrack}>
                  <div style={{ ...barFill, width: `${percent}%` }} />
                </div>
              </div>
            );
          })
        )}
      </section>

      {/* HINT */}
      <div style={{ marginTop: 14, fontSize: 13, opacity: 0.8 }}>
        Tip: Bấm “Xem …” để chuyển sang trang danh sách chi tiết (Users/Journals/Moods).
      </div>

      {/* ✅ TOAST NOTIFY */}
      {notifyOpen && notify && (
        <div style={toastWrap}>
          <div style={toastTitle}>{notify.title || "Thông báo"}</div>
          <div style={toastMsg}>{notify.message || ""}</div>
          <div style={toastMeta}>
            {notify?.meta?.email ? `Email: ${notify.meta.email}` : ""}
          </div>

          <button style={toastClose} onClick={() => setNotifyOpen(false)}>
            Đóng
          </button>
        </div>
      )}
    </div>
  );
}

/* ===================== COMPONENTS ===================== */

function DashCard({ title, value, desc, buttonText, onClick }) {
  return (
    <div style={dashCardStyle}>
      <div style={{ fontSize: 13, opacity: 0.75, marginBottom: 6 }}>{title}</div>
      <div style={{ fontSize: 28, fontWeight: 900, marginBottom: 6 }}>
        {value}
      </div>
      <div style={{ fontSize: 12, opacity: 0.75, marginBottom: 10 }}>{desc}</div>
      <button onClick={onClick} style={dashBtnStyle}>
        {buttonText}
      </button>
    </div>
  );
}

function BellIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <path
        d="M12 22c1.1 0 2-.9 2-2h-4c0 1.1.9 2 2 2ZM18 16v-5a6 6 0 1 0-12 0v5l-2 2v1h16v-1l-2-2Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/* ===================== STYLES ===================== */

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

const grid3 = {
  display: "grid",
  gridTemplateColumns: "repeat(3,minmax(0,1fr))",
  gap: 16,
};

const dashCardStyle = {
  padding: 16,
  borderRadius: 16,
  background: "#020617",
  boxShadow: "0 10px 24px rgba(0,0,0,0.45)",
  border: "1px solid rgba(148,163,184,0.35)",
};

const dashBtnStyle = {
  width: "100%",
  padding: "10px 12px",
  borderRadius: 10,
  border: "1px solid rgba(148,163,184,0.35)",
  background: "rgba(59,130,246,0.15)",
  color: "#e0f2fe",
  cursor: "pointer",
  fontSize: 13,
  fontWeight: 700,
};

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

const pillBtn = (active) => ({
  padding: "8px 12px",
  borderRadius: 999,
  border: "1px solid rgba(148,163,184,0.35)",
  background: active ? "rgba(59,130,246,0.25)" : "rgba(15,23,42,0.9)",
  color: "white",
  cursor: "pointer",
  fontSize: 13,
  fontWeight: 700,
});

const logoutBtn = {
  padding: "8px 12px",
  borderRadius: 999,
  border: "none",
  background: "#ef4444",
  color: "white",
  cursor: "pointer",
  fontSize: 13,
  fontWeight: 800,
};

const ghostBtn = {
  padding: "8px 10px",
  borderRadius: 999,
  border: "1px solid rgba(148,163,184,0.35)",
  background: "rgba(15,23,42,0.9)",
  color: "white",
  cursor: "pointer",
  fontSize: 12,
  fontWeight: 700,
};

const moodRow = {
  display: "flex",
  justifyContent: "space-between",
  fontSize: 13,
  marginBottom: 6,
  opacity: 0.95,
};

const barTrack = {
  width: "100%",
  height: 10,
  borderRadius: 999,
  background: "rgba(15,23,42,1)",
  overflow: "hidden",
};

const barFill = {
  height: "100%",
  background: "#38bdf8",
};

/* ✅ Bell styles */
const bellBtn = {
  position: "relative",
  width: 40,
  height: 40,
  borderRadius: 999,
  border: "1px solid rgba(148,163,184,0.35)",
  background: "rgba(15,23,42,0.9)",
  color: "white",
  cursor: "pointer",
  display: "grid",
  placeItems: "center",
};

const badge = {
  position: "absolute",
  top: -6,
  right: -6,
  minWidth: 18,
  height: 18,
  borderRadius: 999,
  padding: "0 6px",
  background: "#ef4444",
  color: "white",
  fontSize: 11,
  fontWeight: 900,
  display: "grid",
  placeItems: "center",
  border: "2px solid #020617",
};

const dropPanel = {
  position: "absolute",
  right: 0,
  top: 46,
  width: 380,
  padding: 12,
  borderRadius: 14,
  background: "rgba(2,6,23,0.98)",
  border: "1px solid rgba(148,163,184,0.35)",
  boxShadow: "0 12px 28px rgba(0,0,0,0.6)",
  zIndex: 9999,
};

const dropHead = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  marginBottom: 10,
};

const dropLink = {
  border: "none",
  background: "transparent",
  color: "#93c5fd",
  cursor: "pointer",
  fontWeight: 800,
  fontSize: 12,
};

const dropItem = (isRead) => ({
  padding: 10,
  borderRadius: 12,
  border: "1px solid rgba(148,163,184,0.20)",
  background: isRead ? "rgba(15,23,42,0.35)" : "rgba(59,130,246,0.10)",
  marginBottom: 8,
});

const miniDot = {
  display: "inline-block",
  width: 8,
  height: 8,
  borderRadius: 999,
  background: "#38bdf8",
  marginLeft: 8,
};

const dropBtn = {
  flex: 1,
  padding: "10px 12px",
  borderRadius: 12,
  border: "1px solid rgba(148,163,184,0.35)",
  background: "rgba(59,130,246,0.15)",
  color: "white",
  cursor: "pointer",
  fontWeight: 900,
  fontSize: 12,
};

const dropBtnGhost = {
  ...dropBtn,
  background: "rgba(15,23,42,0.9)",
};

/* ✅ Toast styles */
const toastWrap = {
  position: "fixed",
  right: 20,
  bottom: 20,
  width: 360,
  background: "rgba(2,6,23,0.95)",
  border: "1px solid rgba(148,163,184,0.35)",
  borderRadius: 14,
  padding: 14,
  boxShadow: "0 12px 28px rgba(0,0,0,0.6)",
  zIndex: 9999,
};

const toastTitle = { fontWeight: 900, fontSize: 14, marginBottom: 6 };
const toastMsg = {
  fontSize: 13,
  opacity: 0.9,
  marginBottom: 8,
  lineHeight: 1.35,
};
const toastMeta = { fontSize: 12, opacity: 0.7, marginBottom: 10 };

const toastClose = {
  padding: "8px 10px",
  borderRadius: 10,
  border: "1px solid rgba(148,163,184,0.35)",
  background: "rgba(59,130,246,0.15)",
  color: "white",
  cursor: "pointer",
  fontWeight: 800,
  fontSize: 12,
  width: "100%",
};
