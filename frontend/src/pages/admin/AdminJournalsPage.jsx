import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAdminAuth } from "../../context/AdminAuthContext";

const API_URL = "http://127.0.0.1:8000";

export default function AdminJournalsPage() {
  const { adminToken, loadingAdmin, logout } = useAdminAuth();
  const navigate = useNavigate();

  const [journals, setJournals] = useState([]);
  const [deletingJournalId, setDeletingJournalId] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (loadingAdmin) return;
    if (!adminToken) {
      navigate("/admin/login");
      return;
    }
    fetchJournals();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adminToken, loadingAdmin]);

  const fetchJournals = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/admin/journals?limit=50`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (!res.ok) {
        console.error("Fetch admin journals failed", await res.text());
        return;
      }
      setJournals(await res.json());
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteJournal = async (journal) => {
    if (!window.confirm(`Xóa nhật ký: "${journal.title}"?`)) return;

    setDeletingJournalId(journal.id);
    try {
      const res = await fetch(`${API_URL}/admin/journals/${journal.id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${adminToken}` },
      });

      if (!res.ok) {
        console.error("Delete journal failed", await res.text());
        alert("Xóa nhật ký thất bại");
        return;
      }

      setJournals((prev) => prev.filter((j) => j.id !== journal.id));
      alert("Đã xóa nhật ký");
    } catch (err) {
      console.error(err);
      alert("Lỗi khi xóa nhật ký");
    } finally {
      setDeletingJournalId(null);
    }
  };

  if (loadingAdmin) return null;
  if (!adminToken) return null;

  return (
    <div style={pageStyle}>
      <header style={topBarStyle}>
        <div>
          <div style={{ fontSize: 20, fontWeight: 800 }}>Admin · Nhật ký</div>
          <div style={{ fontSize: 12, opacity: 0.75 }}>Quản lý bài viết nhật ký</div>
        </div>

        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <button onClick={() => navigate("/admin")} style={pillBtn()}>
            ← Về Dashboard
          </button>
          <button onClick={fetchJournals} style={pillBtn()}>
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
          <h2 style={{ margin: 0, fontSize: 18 }}>Nhật ký gần đây</h2>
          <div style={{ fontSize: 12, opacity: 0.75 }}>
            Tổng: <b>{journals.length}</b> {loading ? "· Đang tải..." : ""}
          </div>
        </div>

        {journals.length === 0 ? (
          <p style={{ fontSize: 13, opacity: 0.8 }}>
            Chưa có nhật ký nào (hoặc chưa load được).
          </p>
        ) : (
          <>
            <div style={tableHeaderJournals}>
              <span>Tiêu đề</span>
              <span>User ID</span>
              <span>Mood</span>
              <span>Ngày</span>
              <span>Private?</span>
              <span>Hành động</span>
            </div>

            {journals.map((j) => (
              <div key={j.id} style={tableRowJournals}>
                <div style={ellipsisCell} title={j.title}>
                  {j.title || "(Không tiêu đề)"}
                </div>

                <span style={{ fontSize: 12, opacity: 0.85 }}>{j.user_id || "—"}</span>
                <span style={{ fontSize: 12 }}>{j.mood || "—"}</span>

                <span style={{ fontSize: 12, opacity: 0.85 }}>
                  {j.entry_date ? j.entry_date.slice(0, 10) : "—"}
                </span>

                <span style={{ fontSize: 12 }}>
                  {j.is_private ? "🔒 Private" : "🌐 Public"}
                </span>

                <button
                  type="button"
                  onClick={() => handleDeleteJournal(j)}
                  disabled={deletingJournalId === j.id}
                  style={{
                    ...actionBtn("#ef4444"),
                    opacity: deletingJournalId === j.id ? 0.7 : 1,
                  }}
                >
                  {deletingJournalId === j.id ? "Đang xóa..." : "Xóa"}
                </button>
              </div>
            ))}
          </>
        )}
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

const tableHeaderJournals = {
  display: "grid",
  gridTemplateColumns: "1.6fr 1fr 0.7fr 0.7fr 0.7fr 120px",
  fontSize: 13,
  padding: "10px 12px",
  borderBottom: "1px solid rgba(148,163,184,0.3)",
  opacity: 0.85,
};

const tableRowJournals = {
  display: "grid",
  gridTemplateColumns: "1.6fr 1fr 0.7fr 0.7fr 0.7fr 120px",
  padding: "10px 12px",
  borderBottom: "1px solid rgba(15,23,42,1)",
  alignItems: "center",
  gap: 10,
};

const ellipsisCell = {
  fontSize: 13,
  whiteSpace: "nowrap",
  overflow: "hidden",
  textOverflow: "ellipsis",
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
