import React from 'react';

const handleAnalyzeAI = async () => {
  if (!content.trim()) {
    alert('Hãy viết nội dung nhật ký trước khi phân tích AI nhé');
    return;
  }
  setAiLoading(true);
  setAiAnalysis(null);
  try {
    const res = await fetch(`${API_URL}/ai/analyze-journal`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ content }),
    });
    if (!res.ok) {
      console.error('AI analyze failed', await res.text());
      alert('Phân tích AI thất bại');
      return;
    }
    const data = await res.json();
    setAiAnalysis(data);
  } catch (err) {
    console.error('AI analyze error', err);
    alert('Phân tích AI thất bại');
  } finally {
    setAiLoading(false);
  }
};

const handleSuggestPrompts = async () => {
  setAiLoading(true);
  setAiPrompts([]);
  try {
    const res = await fetch(`${API_URL}/ai/suggest-prompts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ mood: mood || null }),
    });
    if (!res.ok) {
      console.error('AI prompts failed', await res.text());
      alert('Lấy gợi ý AI thất bại');
      return;
    }
    const data = await res.json();
    setAiPrompts(data.prompts || []);
  } catch (err) {
    console.error('AI prompts error', err);
    alert('Lấy gợi ý AI thất bại');
  } finally {
    setAiLoading(false);
  }
};

export default function JournalItem({ item, onEdit, onDelete }) {
  const dateStr = item.entry_date
    ? item.entry_date.substring(0, 10)
    : new Date(item.created_at).toLocaleDateString('vi-VN');

  const moodLabelMap = {
    happy: '😊 Vui',
    sad: '😢 Buồn',
    neutral: '😐 Bình thường',
    angry: '😡 Tức giận',
    excited: '🤩 Hào hứng'
  };

  return (
    <div
      style={{
        borderRadius: 12,
        padding: 14,
        background: 'radial-gradient(circle at top left, #1d283a, #020617)',
        border: '1px solid #1f2937',
        display: 'flex',
        flexDirection: 'column',
        gap: 6
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
        <h3 style={{ margin: 0, fontSize: 16 }}>{item.title}</h3>
        <span style={{ fontSize: 12, color: '#9ca3af' }}>{dateStr}</span>
      </div>
      {item.mood && (
        <span style={{ fontSize: 13, color: '#a5b4fc' }}>
          Tâm trạng: {moodLabelMap[item.mood] || item.mood}
        </span>
      )}
      <p
        style={{
          margin: '4px 0',
          fontSize: 14,
          color: '#e5e7eb',
          whiteSpace: 'pre-wrap'
        }}
      >
        {item.content.length > 250 ? item.content.slice(0, 250) + '...' : item.content}
      </p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 4 }}>
        {item.tags &&
          item.tags.map((tag) => (
            <span
              key={tag}
              style={{
                fontSize: 11,
                padding: '2px 6px',
                borderRadius: 999,
                background: 'rgba(96,165,250,0.12)',
                color: '#bfdbfe'
              }}
            >
              #{tag}
            </span>
          ))}
        {item.is_private && (
          <span
            style={{
              marginLeft: 'auto',
              fontSize: 11,
              padding: '2px 6px',
              borderRadius: 999,
              background: 'rgba(248,113,113,0.15)',
              color: '#fecaca'
            }}
          >
            Private
          </span>
        )}
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 6 }}>
        <button
          onClick={onEdit}
          style={{
            padding: '6px 10px',
            borderRadius: 999,
            border: 'none',
            background: '#111827',
            color: '#e5e7eb',
            cursor: 'pointer',
            fontSize: 13
          }}
        >
          Sửa
        </button>
        <button
          onClick={onDelete}
          style={{
            padding: '6px 10px',
            borderRadius: 999,
            border: 'none',
            background: '#ef4444',
            color: 'white',
            cursor: 'pointer',
            fontSize: 13
          }}
        >
          Xóa
        </button>
      </div>
    </div>
  );
}
