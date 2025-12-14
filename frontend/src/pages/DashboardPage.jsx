import React, { useEffect, useState } from 'react';
import Layout from '../components/Layout';
import { useAuth } from '../context/AuthContext';

const API_URL = 'http://localhost:8000';

// mapping màu cho mood
const MOOD_COLORS = {
  Vui: '#22c55e',
  Buồn: '#ef4444',
  'Mệt mỏi': '#f97316',
  'Hào hứng': '#3b82f6',
};

function formatDate(dateStr) {
  if (!dateStr) return '';
  // backend trả entry_date dạng "2025-12-03"
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString('vi-VN');
  } catch {
    return dateStr;
  }
}

export default function DashboardPage() {
  const { token } = useAuth();
  const [moodStats, setMoodStats] = useState(null);
  const [recentJournals, setRecentJournals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingJournals, setLoadingJournals] = useState(true);

  // dữ liệu đã xử lý cho UI
  const [totalEntries, setTotalEntries] = useState(0);
  const [activeDays, setActiveDays] = useState(0);
  const [topMood, setTopMood] = useState(null);
  const [calendarDays, setCalendarDays] = useState([]); // 30 ngày gần nhất

  // lấy thống kê mood
  const fetchMoodStats = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/journals/stats/mood`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!res.ok) {
        console.error('Fetch mood stats failed', await res.text());
        return;
      }
      const data = await res.json();
      setMoodStats(data);
      setTotalEntries(data.total || 0);
      if (data.stats && data.stats.length > 0) {
        const sorted = [...data.stats].sort((a, b) => b.count - a.count);
        setTopMood(sorted[0]);
      } else {
        setTopMood(null);
      }
    } catch (err) {
      console.error('Error fetching mood stats', err);
    } finally {
      setLoading(false);
    }
  };

  // lấy nhật ký 30 ngày gần đây để vẽ lịch + timeline
  const fetchRecentJournals = async () => {
    if (!token) return;
    setLoadingJournals(true);

    const today = new Date();
    const fromDate = new Date();
    fromDate.setDate(today.getDate() - 29); // 30 ngày gần nhất

    const params = new URLSearchParams();
    params.append('from_date', fromDate.toISOString().slice(0, 10));
    params.append('to_date', today.toISOString().slice(0, 10));

    try {
      const res = await fetch(`${API_URL}/journals?${params.toString()}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!res.ok) {
        console.error('Fetch recent journals failed', await res.text());
        return;
      }
      const data = await res.json();
      setRecentJournals(data);

      // tính số ngày có viết
      const daySet = new Set(
        data
          .map((j) => j.entry_date)
          .filter(Boolean)
      );
      setActiveDays(daySet.size);

      // chuẩn bị dữ liệu calendar 30 ngày gần nhất
      const dayMap = {};
      data.forEach((j) => {
        if (!j.entry_date) return;
        const key = j.entry_date; // "yyyy-mm-dd"
        if (!dayMap[key]) {
          dayMap[key] = { count: 0, moods: {} };
        }
        dayMap[key].count += 1;
        if (j.mood) {
          dayMap[key].moods[j.mood] = (dayMap[key].moods[j.mood] || 0) + 1;
        }
      });

      const calDays = [];
      for (let i = 29; i >= 0; i--) {
        const d = new Date();
        d.setDate(today.getDate() - i);
        const key = d.toISOString().slice(0, 10);
        const info = dayMap[key] || { count: 0, moods: {} };

        // chọn mood chiếm nhiều nhất trong ngày
        let dominantMood = null;
        let maxCount = 0;
        for (const [mood, c] of Object.entries(info.moods)) {
          if (c > maxCount) {
            maxCount = c;
            dominantMood = mood;
          }
        }

        calDays.push({
          date: key,
          label: d.getDate(),
          count: info.count,
          dominantMood,
        });
      }
      setCalendarDays(calDays);
    } catch (err) {
      console.error('Error fetching recent journals', err);
    } finally {
      setLoadingJournals(false);
    }
  };

  useEffect(() => {
    if (!token) return;
    fetchMoodStats();
    fetchRecentJournals();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const hasStats = moodStats && moodStats.total > 0;

  return (
    <Layout>
      <h1 style={{ fontSize: 28, fontWeight: 700, marginBottom: 8 }}>Thống kê cảm xúc</h1>
      <p style={{ marginBottom: 20, fontSize: 14, opacity: 0.8 }}>
        Xem lại bức tranh tổng thể về tâm trạng của bạn trong các nhật ký đã viết.
      </p>

      {/* Nếu chưa có dữ liệu */}
      {!loading && !hasStats && recentJournals.length === 0 && (
        <p style={{ fontSize: 14 }}>
          Bạn chưa có dữ liệu để thống kê. Hãy viết vài nhật ký trước nhé ✍️
        </p>
      )}

      {/* Thẻ tổng quan */}
      <section
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
          gap: 16,
          marginBottom: 24,
        }}
      >
        <div
          style={{
            padding: 16,
            borderRadius: 16,
            background: '#020617',
            boxShadow: '0 8px 20px rgba(0,0,0,0.4)',
            border: '1px solid rgba(148,163,184,0.3)',
          }}
        >
          <div style={{ fontSize: 12, opacity: 0.7, marginBottom: 4 }}>Tổng số nhật ký</div>
          <div style={{ fontSize: 24, fontWeight: 700 }}>{totalEntries}</div>
          <div style={{ fontSize: 12, opacity: 0.7, marginTop: 8 }}>
            Tính từ 30 ngày gần đây
          </div>
        </div>
        <div
          style={{
            padding: 16,
            borderRadius: 16,
            background: '#020617',
            boxShadow: '0 8px 20px rgba(0,0,0,0.4)',
            border: '1px solid rgba(148,163,184,0.3)',
          }}
        >
          <div style={{ fontSize: 12, opacity: 0.7, marginBottom: 4 }}>Số ngày có viết</div>
          <div style={{ fontSize: 24, fontWeight: 700 }}>{activeDays}</div>
          <div style={{ fontSize: 12, opacity: 0.7, marginTop: 8 }}>
            Trong 30 ngày gần nhất
          </div>
        </div>
        <div
          style={{
            padding: 16,
            borderRadius: 16,
            background: '#020617',
            boxShadow: '0 8px 20px rgba(0,0,0,0.4)',
            border: '1px solid rgba(148,163,184,0.3)',
          }}
        >
          <div style={{ fontSize: 12, opacity: 0.7, marginBottom: 4 }}>Tâm trạng hay gặp nhất</div>
          <div style={{ fontSize: 20, fontWeight: 700 }}>
            {topMood ? topMood.mood : 'Chưa có dữ liệu'}
          </div>
          {topMood && (
            <div style={{ fontSize: 12, opacity: 0.7, marginTop: 8 }}>
              {topMood.count} lần xuất hiện
            </div>
          )}
        </div>
      </section>

      <section
        style={{
          display: 'grid',
          gridTemplateColumns: '2fr 1.4fr',
          gap: 24,
          alignItems: 'flex-start',
          marginBottom: 32,
        }}
      >
        {/* Biểu đồ mood phân bố */}
        <div
          style={{
            padding: 16,
            borderRadius: 16,
            background: '#020617',
            boxShadow: '0 10px 24px rgba(0,0,0,0.45)',
            border: '1px solid rgba(148,163,184,0.35)',
          }}
        >
          <h2 style={{ fontSize: 18, marginBottom: 10 }}>Phân bố tâm trạng</h2>
          {!hasStats ? (
            <p style={{ fontSize: 13, opacity: 0.8 }}>
              Chưa có đủ dữ liệu về tâm trạng. Hãy chọn mood khi viết nhật ký để xem biểu đồ nhé.
            </p>
          ) : (
            <>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 8 }}>
                {moodStats.stats.map((s) => {
                  const percent = moodStats.total
                    ? Math.round((s.count / moodStats.total) * 100)
                    : 0;
                  const color = MOOD_COLORS[s.mood] || '#38bdf8';
                  return (
                    <div key={s.mood}>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          fontSize: 13,
                          marginBottom: 4,
                        }}
                      >
                        <span>{s.mood}</span>
                        <span>
                          {s.count} ({percent}%)
                        </span>
                      </div>
                      <div
                        style={{
                          width: '100%',
                          height: 10,
                          borderRadius: 999,
                          background: 'rgba(15,23,42,1)',
                          overflow: 'hidden',
                        }}
                      >
                        <div
                          style={{
                            width: `${percent}%`,
                            height: '100%',
                            background: color,
                            transition: 'width 0.3s ease',
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Calendar 30 ngày gần đây */}
        <div
          style={{
            padding: 16,
            borderRadius: 16,
            background: '#020617',
            boxShadow: '0 10px 24px rgba(0,0,0,0.45)',
            border: '1px solid rgba(148,163,184,0.35)',
          }}
        >
          <h2 style={{ fontSize: 18, marginBottom: 10 }}>Hoạt động 30 ngày gần đây</h2>
          {loadingJournals ? (
            <p style={{ fontSize: 13 }}>Đang tải dữ liệu...</p>
          ) : (
            <>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(10, 1fr)',
                  gap: 4,
                  marginTop: 8,
                  marginBottom: 8,
                }}
              >
                {calendarDays.map((d) => {
                  const colorBase =
                    d.count === 0
                      ? 'rgba(30,41,59,1)'
                      : MOOD_COLORS[d.dominantMood] || '#38bdf8';
                  const opacity = d.count === 0 ? 0.4 : 0.9;
                  return (
                    <div
                      key={d.date}
                      title={`${formatDate(d.date)} • ${d.count} nhật ký${d.dominantMood ? ` • Mood: ${d.dominantMood}` : ''
                        }`}
                      style={{
                        width: 20,
                        height: 20,
                        borderRadius: 6,
                        background: colorBase,
                        opacity,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 11,
                        color: 'white',
                      }}
                    >
                      {d.label}
                    </div>
                  );
                })}
              </div>
              <div style={{ fontSize: 11, opacity: 0.7 }}>
                Mỗi ô là một ngày (30 ngày gần nhất). Màu đậm hơn = nhiều nhật ký hơn.
              </div>
            </>
          )}
        </div>
      </section>

      {/* Timeline các nhật ký gần đây */}
      <section
        style={{
          padding: 16,
          borderRadius: 16,
          background: '#020617',
          boxShadow: '0 10px 24px rgba(0,0,0,0.45)',
          border: '1px solid rgba(148,163,184,0.35)',
        }}
      >
        <h2 style={{ fontSize: 18, marginBottom: 10 }}>Dòng thời gian gần đây</h2>
        {loadingJournals ? (
          <p style={{ fontSize: 13 }}>Đang tải nhật ký...</p>
        ) : recentJournals.length === 0 ? (
          <p style={{ fontSize: 13, opacity: 0.8 }}>
            Chưa có nhật ký nào trong 30 ngày gần nhất.
          </p>
        ) : (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
              marginTop: 8,
            }}
          >
            {recentJournals
              .slice() // clone array
              .sort((a, b) => (a.entry_date < b.entry_date ? 1 : -1))
              .slice(0, 8)
              .map((j) => (
                <div
                  key={j.id}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '120px 1fr',
                    gap: 16,
                    alignItems: 'flex-start',
                  }}
                >
                  <div style={{ fontSize: 12, opacity: 0.8 }}>
                    <div>{formatDate(j.entry_date)}</div>
                    <div>{j.mood || 'Không rõ tâm trạng'}</div>
                  </div>
                  <div
                    style={{
                      padding: 10,
                      borderRadius: 12,
                      border: '1px solid rgba(148,163,184,0.3)',
                      background: 'rgba(15,23,42,0.9)',
                    }}
                  >
                    <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 4 }}>
                      {j.title}
                    </div>
                    <div
                      style={{
                        fontSize: 13,
                        opacity: 0.9,
                        overflow: 'hidden',
                        wordBreak: 'break-word',
                        display: '-webkit-box',
                        WebkitLineClamp: 10,        // tối đa 2 dòng
                        WebkitBoxOrient: 'vertical',
                      }}
                    >
                      {j.content}
                    </div>

                  </div>
                </div>
              ))}
          </div>
        )}
      </section>
    </Layout>
  );
}
