import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAdminAuth } from "../../context/AdminAuthContext";

const API_URL = "http://127.0.0.1:8000";

export default function AdminMoodsPage() {
  const { adminToken, loadingAdmin, logout } = useAdminAuth();
  const navigate = useNavigate();

  const [stats, setStats] = useState(null);

  const totalJournals = stats?.total_journals ?? 0;
  const moodList = useMemo(() => stats?.mood_stats || [], [stats]);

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
      } catch (e) {
        console.error(e);
      }
    };

    fetchOverview();
  }, [adminToken, loadingAdmin, navigate]);

  if (loadingAdmin) return null;
  if (!adminToken) return null;

  return (
    <div style={pageStyle}>
      <header style={topBarStyle}>
        <div>
          <div style={{ fontSize: 20, fontWeight: 800 }}>Admin · Mood</div>
          <div style={{ fontSize: 12, opacity: 0.75 }}>Thống kê tâm trạng toàn hệ thống</div>
        </div>

        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <button onClick={() => navigate("/admin")} style={pillBtn(false)}>Dashboard</button>
          <button onClick={() => navigate("/admin/users")} style={pillBtn(false)}>Người dùng</button>
          <button onClick={() => navigate("/admin/journals")} style={pillBtn(false)}>Nhật ký</button>
          <button onClick={() => navigate("/admin/moods")} style={pillBtn(true)}>Mood</button>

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

      <section style={{ ...panelStyle, maxWidth: 720 }}>
        <div style={panelHeader}>
          <h2 style={{ margin: 0, fontSize: 18 }}>Phân bố tâm trạng</h2>
          <div style={{ fontSize: 12, opacity: 0.75 }}>
            Tổng nhật ký: <b>{totalJournals}</b>
          </div>
        </div>

        {!moodList || moodList.length === 0 ? (
          <p style={{ fontSize: 13, opacity: 0.8 }}>Chưa có đủ dữ liệu mood.</p>
        ) : (
          moodList.map((m) => {
            const percent = totalJournals ? Math.round((m.count / totalJournals) * 100) : 0;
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
    </div>
  );
}

/* styles */
const pageStyle = { minHeight: "100vh", background: "#020617", color: "white", padding: 24 };
const topBarStyle = { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18, paddingBottom: 12, borderBottom: "1px solid rgba(148,163,184,0.25)" };
const panelStyle = { padding: 16, borderRadius: 16, background: "#020617", boxShadow: "0 10px 24px rgba(0,0,0,0.45)", border: "1px solid rgba(148,163,184,0.35)" };
const panelHeader = { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 };
const pillBtn = (active) => ({ padding: "8px 12px", borderRadius: 999, border: "1px solid rgba(148,163,184,0.35)", background: active ? "rgba(59,130,246,0.25)" : "rgba(15,23,42,0.9)", color: "white", cursor: "pointer", fontSize: 13, fontWeight: 700 });
const logoutBtn = { padding: "8px 12px", borderRadius: 999, border: "none", background: "#ef4444", color: "white", cursor: "pointer", fontSize: 13, fontWeight: 800 };
const moodRow = { display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 6, opacity: 0.95 };
const barTrack = { width: "100%", height: 10, borderRadius: 999, background: "rgba(15,23,42,1)", overflow: "hidden" };
const barFill = { height: "100%", background: "#38bdf8" };
