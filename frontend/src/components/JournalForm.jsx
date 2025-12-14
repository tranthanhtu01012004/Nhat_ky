import React, { useEffect, useState } from 'react';

const moods = [
  { value: '', label: 'Không chọn' },
  { value: 'happy', label: 'Vui' },
  { value: 'sad', label: 'Buồn' },
  { value: 'neutral', label: 'Bình thường' },
  { value: 'angry', label: 'Tức giận' },
  { value: 'excited', label: 'Hào hứng' }
];

export default function JournalForm({ initialValues, onSubmit, onCancel }) {
  const [form, setForm] = useState({
    title: '',
    content: '',
    mood: '',
    is_private: true,
    entry_date: '',
    tags: ''
  });

  useEffect(() => {
    if (initialValues) {
      setForm({
        title: initialValues.title || '',
        content: initialValues.content || '',
        mood: initialValues.mood || '',
        is_private: initialValues.is_private ?? true,
        entry_date: initialValues.entry_date ? initialValues.entry_date.substring(0, 10) : '',
        tags: initialValues.tags ? initialValues.tags.join(', ') : ''
      });
    }
  }, [initialValues]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const payload = {
      title: form.title,
      content: form.content,
      mood: form.mood || null,
      is_private: form.is_private,
      entry_date: form.entry_date || null,
      tags: form.tags
        ? form.tags
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean)
        : []
    };
    onSubmit(payload);
  };

  return (
    <form
      onSubmit={handleSubmit}
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
        background: '#020617',
        padding: 16,
        borderRadius: 12,
        border: '1px solid #1f2937',
        boxShadow: '0 10px 30px rgba(15,23,42,0.8)'
      }}
    >
      <input
        type="text"
        name="title"
        placeholder="Tiêu đề hôm nay..."
        value={form.title}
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
      <textarea
        name="content"
        placeholder="Hôm nay bạn cảm thấy thế nào?"
        value={form.content}
        onChange={handleChange}
        required
        rows={5}
        style={{
          padding: 8,
          borderRadius: 8,
          border: '1px solid #374151',
          background: '#020617',
          color: '#e5e7eb'
        }}
      />
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 160 }}>
          <label style={{ fontSize: 13 }}>
            Ngày
            <input
              type="date"
              name="entry_date"
              value={form.entry_date}
              onChange={handleChange}
              style={{
                marginTop: 4,
                padding: 6,
                borderRadius: 8,
                border: '1px solid #374151',
                background: '#020617',
                color: '#e5e7eb',
                width: '100%'
              }}
            />
          </label>
        </div>
        <div style={{ flex: 1, minWidth: 160 }}>
          <label style={{ fontSize: 13 }}>
            Tâm trạng
            <select
              name="mood"
              value={form.mood}
              onChange={handleChange}
              style={{
                marginTop: 4,
                padding: 6,
                borderRadius: 8,
                border: '1px solid #374151',
                background: '#020617',
                color: '#e5e7eb',
                width: '100%'
              }}
            >
              {moods.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
      <label style={{ fontSize: 13 }}>
        Tags (cách nhau bởi dấu phẩy)
        <input
          type="text"
          name="tags"
          value={form.tags}
          onChange={handleChange}
          placeholder="ví dụ: học tập, deadline, crush..."
          style={{
            marginTop: 4,
            padding: 6,
            borderRadius: 8,
            border: '1px solid #374151',
            background: '#020617',
            color: '#e5e7eb',
            width: '100%'
          }}
        />
      </label>
      <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
        <input
          type="checkbox"
          name="is_private"
          checked={form.is_private}
          onChange={handleChange}
        />
        Chỉ mình tôi (private)
      </label>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            style={{
              padding: '8px 14px',
              borderRadius: 999,
              border: 'none',
              background: '#111827',
              color: '#e5e7eb',
              cursor: 'pointer'
            }}
          >
            Hủy
          </button>
        )}
        <button
          type="submit"
          style={{
            padding: '8px 14px',
            borderRadius: 999,
            border: 'none',
            background: 'linear-gradient(to right, #22c55e, #16a34a)',
            color: 'white',
            cursor: 'pointer',
            fontWeight: 500
          }}
        >
          Lưu nhật ký
        </button>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8 }}>
  <div style={{ display: 'flex', gap: 8 }}>
    <button
      type="button"
      onClick={handleAnalyzeAI}
      disabled={aiLoading}
      style={{
        padding: '4px 10px',
        borderRadius: 999,
        border: '1px solid rgba(148,163,184,0.4)',
        background: '#020617',
        color: 'white',
        fontSize: 12,
        cursor: 'pointer',
      }}
    >
      🧠 Phân tích cảm xúc
    </button>
    <button
      type="button"
      onClick={handleSuggestPrompts}
      disabled={aiLoading}
      style={{
        padding: '4px 10px',
        borderRadius: 999,
        border: '1px solid rgba(148,163,184,0.4)',
        background: '#020617',
        color: 'white',
        fontSize: 12,
        cursor: 'pointer',
      }}
    >
      💡 Gợi ý câu hỏi
    </button>
  </div>
  {aiLoading && (
    <div style={{ fontSize: 12, opacity: 0.8 }}>AI đang suy nghĩ...</div>
  )}
</div>

    </form>
  );
}
