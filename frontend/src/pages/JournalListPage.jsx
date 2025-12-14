// src/pages/JournalListPage.jsx
import React, { useEffect, useState } from 'react';
import Layout from '../components/Layout';
import { useAuth } from '../context/AuthContext';

const API_URL = 'http://127.0.0.1:8000';
const PAGE_SIZE = 3; // 👉 số nhật ký mỗi trang

const MOODS = [
  { value: '', label: 'Tất cả' },
  { value: 'Vui', label: 'Vui' },
  { value: 'Buồn', label: 'Buồn' },
  { value: 'Mệt mỏi', label: 'Mệt mỏi' },
  { value: 'Hào hứng', label: 'Hào hứng' },
];

const CATEGORIES = [
  { value: '', label: 'Tất cả chủ đề' },
  { value: 'Cuộc sống', label: 'Cuộc sống' },
  { value: 'Công việc', label: 'Công việc' },
  { value: 'Học tập', label: 'Học tập' },
  { value: 'Gia đình', label: 'Gia đình' },
  { value: 'Sức khỏe', label: 'Sức khỏe' },
];

export default function JournalListPage() {
  const { token } = useAuth();
  const [journals, setJournals] = useState([]);
  const [loading, setLoading] = useState(false);

  // 👉 phân trang
  const [currentPage, setCurrentPage] = useState(1);

  // form tạo / sửa nhật ký
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [mood, setMood] = useState('');
  const [category, setCategory] = useState('');
  const [entryDate, setEntryDate] = useState(
    () => new Date().toISOString().slice(0, 10)
  );
  const [tagsInput, setTagsInput] = useState('');
  const [isPrivate, setIsPrivate] = useState(true);
  const [isPinned, setIsPinned] = useState(false);

  // đang chỉnh sửa bài nào? null = tạo mới
  const [editingId, setEditingId] = useState(null);

  // filter
  const [search, setSearch] = useState('');
  const [filterMood, setFilterMood] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [filterTag, setFilterTag] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  // AI
  const [aiAnalysis, setAiAnalysis] = useState(null);
  const [aiPrompts, setAiPrompts] = useState([]);
  const [aiLoading, setAiLoading] = useState(false);

  const fetchJournals = async () => {
    if (!token) return;
    setLoading(true);

    const params = new URLSearchParams();
    if (search) params.append('q', search);
    if (filterMood) params.append('mood', filterMood);
    if (filterCategory) params.append('category', filterCategory);
    if (filterTag) params.append('tag', filterTag);
    if (fromDate) params.append('from_date', fromDate);
    if (toDate) params.append('to_date', toDate);

    try {
      const res = await fetch(`${API_URL}/journals?${params.toString()}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!res.ok) {
        console.error('Fetch journals failed', await res.text());
        return;
      }
      const data = await res.json();
      setJournals(data);
      setCurrentPage(1); // 👉 mỗi lần load/filter thì quay lại trang 1
    } catch (err) {
      console.error('Error fetching journals', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchJournals();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const resetForm = () => {
    setTitle('');
    setContent('');
    setMood('');
    setCategory('');
    setTagsInput('');
    setIsPrivate(true);
    setIsPinned(false);
    setEntryDate(new Date().toISOString().slice(0, 10));
    setAiAnalysis(null);
    setAiPrompts([]);
    setEditingId(null);
  };

  const handleSubmitJournal = async (e) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) {
      alert('Tiêu đề và nội dung không được để trống');
      return;
    }

    const tags = tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const payload = {
      title,
      content,
      mood: mood || null,
      category: category || null,
      is_private: isPrivate,
      is_pinned: isPinned,
      entry_date: entryDate,
      tags,
    };

    try {
      if (!editingId) {
        // TẠO MỚI
        const res = await fetch(`${API_URL}/journals`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        });

        if (!res.ok) {
          console.error('Create journal failed', await res.text());
          alert('Lưu nhật ký thất bại');
          return;
        }

        const newJournal = await res.json();
        setJournals((prev) => [newJournal, ...prev]);
        resetForm();
        setCurrentPage(1); // đưa về trang đầu để thấy bài mới
        alert('Lưu nhật ký thành công');
      } else {
        // CẬP NHẬT
        const res = await fetch(`${API_URL}/journals/${editingId}`, {
          method: 'PUT', // hoặc PATCH nếu backend dùng PATCH
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        });

        if (!res.ok) {
          console.error('Update journal failed', await res.text());
          alert('Cập nhật nhật ký thất bại');
          return;
        }

        const updated = await res.json();
        setJournals((prev) =>
          prev.map((j) => (j.id === editingId ? updated : j))
        );
        resetForm();
        alert('Cập nhật nhật ký thành công');
      }
    } catch (err) {
      console.error('Error saving journal', err);
      alert('Xử lý thất bại');
    }
  };

  const handleFilterSubmit = (e) => {
    e.preventDefault();
    fetchJournals();
  };

  // khi bấm Sửa
  const handleEditClick = (journal) => {
    setEditingId(journal.id);
    setTitle(journal.title || '');
    setContent(journal.content || '');
    setMood(journal.mood || '');
    setCategory(journal.category || '');
    setEntryDate(journal.entry_date || new Date().toISOString().slice(0, 10));
    setTagsInput(journal.tags ? journal.tags.join(', ') : '');
    setIsPrivate(!!journal.is_private);
    setIsPinned(!!journal.is_pinned);
    setAiAnalysis(null);
    setAiPrompts([]);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // khi bấm Xóa
  const handleDeleteClick = async (id) => {
    if (!window.confirm('Bạn có chắc muốn xóa nhật ký này?')) return;
    try {
      const res = await fetch(`${API_URL}/journals/${id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!res.ok) {
        console.error('Delete journal failed', await res.text());
        alert('Xóa nhật ký thất bại');
        return;
      }
      setJournals((prev) => prev.filter((j) => j.id !== id));
      if (editingId === id) {
        resetForm();
      }
    } catch (err) {
      console.error('Error deleting journal', err);
      alert('Xóa nhật ký thất bại');
    }
  };

  // ====== AI HANDLERS ======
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

  // ======= TÍNH TOÁN PHÂN TRANG =======
  const totalPages = Math.max(1, Math.ceil(journals.length / PAGE_SIZE));
  const currentPageSafe = Math.min(currentPage, totalPages);
  const startIndex = (currentPageSafe - 1) * PAGE_SIZE;
  const currentJournals = journals.slice(
    startIndex,
    startIndex + PAGE_SIZE
  );

  const handlePageChange = (page) => {
    if (page < 1 || page > totalPages) return;
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <Layout>
      <h1 style={{ fontSize: 28, fontWeight: 700, marginBottom: 8 }}>Nhật ký của tôi</h1>
      <p style={{ marginBottom: 20, fontSize: 14, opacity: 0.8 }}>
        Viết lại cảm xúc mỗi ngày, để tương lai nhìn lại và mỉm cười.
      </p>

      {/* Bộ lọc */}
      <form
        onSubmit={handleFilterSubmit}
        style={{
          marginBottom: 20,
          padding: 16,
          borderRadius: 12,
          background: '#020617',
          boxShadow: '0 8px 24px rgba(0,0,0,0.35)',
          display: 'grid',
          gridTemplateColumns: '2fr 1fr 1fr 1fr',
          gap: 12,
          alignItems: 'end',
        }}
      >
        <div>
          <label style={{ fontSize: 12, opacity: 0.8 }}>Tìm kiếm</label>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Nhập từ khóa..."
            style={filterInputStyle}
          />
        </div>
        <div>
          <label style={{ fontSize: 12, opacity: 0.8 }}>Tâm trạng</label>
          <select
            value={filterMood}
            onChange={(e) => setFilterMood(e.target.value)}
            style={filterInputStyle}
          >
            {MOODS.map((m) => (
              <option key={m.value || 'all'} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label style={{ fontSize: 12, opacity: 0.8 }}>Chủ đề</label>
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            style={filterInputStyle}
          >
            {CATEGORIES.map((c) => (
              <option key={c.value || 'all'} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label style={{ fontSize: 12, opacity: 0.8 }}>Tag</label>
          <input
            type="text"
            value={filterTag}
            onChange={(e) => setFilterTag(e.target.value)}
            placeholder="vd: crush"
            style={filterInputStyle}
          />
        </div>
        <div>
          <label style={{ fontSize: 12, opacity: 0.8 }}>Từ ngày</label>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            style={filterInputStyle}
          />
        </div>
        <div>
          <label style={{ fontSize: 12, opacity: 0.8 }}>Đến ngày</label>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            style={filterInputStyle}
          />
        </div>
        <div />
        <div style={{ textAlign: 'right' }}>
          <button
            type="submit"
            style={{
              marginTop: 14,
              padding: '8px 16px',
              borderRadius: 999,
              border: 'none',
              background: 'linear-gradient(to right, #22c55e, #16a34a)',
              color: 'white',
              fontWeight: 600,
              cursor: 'pointer',
              fontSize: 13,
            }}
          >
            Áp dụng bộ lọc
          </button>
        </div>
      </form>

      {/* Form tạo / sửa nhật ký */}
      <section
        style={{
          marginBottom: 24,
          padding: 16,
          borderRadius: 16,
          background: '#020617',
          boxShadow: '0 12px 30px rgba(0,0,0,0.4)',
        }}
      >
        <h2 style={{ fontSize: 20, marginBottom: 10 }}>
          {editingId ? '✏️ Chỉnh sửa nhật ký' : '+ Viết nhật ký'}
        </h2>
        {editingId && (
          <div
            style={{
              fontSize: 12,
              marginBottom: 8,
              color: '#fbbf24',
            }}
          >
            Đang chỉnh sửa một nhật ký.{' '}
            <button
              type="button"
              onClick={resetForm}
              style={{
                border: 'none',
                background: 'transparent',
                color: '#60a5fa',
                cursor: 'pointer',
                textDecoration: 'underline',
              }}
            >
              Hủy chỉnh sửa
            </button>
          </div>
        )}

        <form
          onSubmit={handleSubmitJournal}
          style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}
        >
          <div style={{ gridColumn: '1 / 3' }}>
            <label style={{ fontSize: 12, opacity: 0.8 }}>Tiêu đề</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Hôm nay có gì thú vị?"
              style={{
                width: '100%',
                padding: '8px 12px',
                borderRadius: 999,
                border: '1px solid #1f2937',
                background: '#020617',
                color: 'white',
                fontSize: 14,
              }}
            />
          </div>

          <div style={{ gridColumn: '1 / 3' }}>
            <label style={{ fontSize: 12, opacity: 0.8 }}>Nội dung</label>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={4}
              placeholder="Viết hết những suy nghĩ của bạn ra đây..."
              style={{
                width: '100%',
                padding: 12,
                borderRadius: 16,
                border: '1px solid #1f2937',
                background: '#020617',
                color: 'white',
                fontSize: 14,
                resize: 'vertical',
              }}
            />
          </div>

          {/* AI Buttons */}
          <div style={{ gridColumn: '1 / 3', marginTop: -10 }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={handleAnalyzeAI}
                  disabled={aiLoading}
                  style={aiButtonStyle}
                >
                  🧠 Phân tích cảm xúc
                </button>
                <button
                  type="button"
                  onClick={handleSuggestPrompts}
                  disabled={aiLoading}
                  style={aiButtonStyle}
                >
                  💡 Gợi ý câu hỏi
                </button>
              </div>
              {aiLoading && (
                <div style={{ fontSize: 12, opacity: 0.8 }}>
                  AI đang suy nghĩ...
                </div>
              )}
            </div>
          </div>

          <div>
            <label style={{ fontSize: 12, opacity: 0.8 }}>Ngày</label>
            <input
              type="date"
              value={entryDate}
              onChange={(e) => setEntryDate(e.target.value)}
              style={filterInputStyle}
            />
          </div>

          <div>
            <label style={{ fontSize: 12, opacity: 0.8 }}>Tâm trạng</label>
            <select
              value={mood}
              onChange={(e) => setMood(e.target.value)}
              style={filterInputStyle}
            >
              <option value="">Không chọn</option>
              {MOODS.filter((m) => m.value).map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label style={{ fontSize: 12, opacity: 0.8 }}>Chủ đề</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              style={filterInputStyle}
            >
              <option value="">Không chọn</option>
              {CATEGORIES.filter((c) => c.value).map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label style={{ fontSize: 12, opacity: 0.8 }}>
              Tags (cách nhau bởi dấu phẩy)
            </label>
            <input
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder="vd: crush, công việc, bài kiểm tra"
              style={filterInputStyle}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label style={{ fontSize: 12, opacity: 0.8 }}>Tùy chọn</label>
            <label style={{ fontSize: 13 }}>
              <input
                type="checkbox"
                checked={isPrivate}
                onChange={(e) => setIsPrivate(e.target.checked)}
                style={{ marginRight: 6 }}
              />
              Chỉ mình tôi (private)
            </label>
            <label style={{ fontSize: 13 }}>
              <input
                type="checkbox"
                checked={isPinned}
                onChange={(e) => setIsPinned(e.target.checked)}
                style={{ marginRight: 6 }}
              />
              Ghim nhật ký này 📌
            </label>
          </div>

          <div style={{ gridColumn: '1 / 3', textAlign: 'right', marginTop: 4 }}>
            <button
              type="submit"
              style={{
                padding: '8px 18px',
                borderRadius: 999,
                border: 'none',
                background: editingId
                  ? 'linear-gradient(to right, #f97316, #ea580c)'
                  : 'linear-gradient(to right, #22c55e, #16a34a)',
                color: 'white',
                fontWeight: 600,
                cursor: 'pointer',
                fontSize: 14,
              }}
            >
              {editingId ? 'Cập nhật nhật ký' : 'Lưu nhật ký'}
            </button>
          </div>
        </form>
      </section>

      {/* 🧠 Góc nhìn từ AI */}
      {(aiAnalysis || aiPrompts.length > 0) && (
        <section
          style={{
            marginBottom: 24,
            padding: 16,
            borderRadius: 16,
            background: '#020617',
            boxShadow: '0 10px 24px rgba(0,0,0,0.45)',
            border: '1px solid rgba(148,163,184,0.35)',
          }}
        >
          <h3 style={{ fontSize: 16, marginBottom: 8 }}>Góc nhìn từ AI</h3>

          {aiAnalysis && (
            <div style={{ marginBottom: 12, fontSize: 13 }}>
              <div>
                <b>Tâm trạng:</b> {aiAnalysis.mood} (score:{' '}
                {aiAnalysis.sentiment_score})
              </div>
              {aiAnalysis.keywords?.length > 0 && (
                <div style={{ marginTop: 4 }}>
                  <b>Từ khóa nổi bật:</b>{' '}
                  {aiAnalysis.keywords.map((k) => (
                    <span key={k} style={keywordChipStyle}>
                      #{k}
                    </span>
                  ))}
                </div>
              )}
              <div style={{ marginTop: 6 }}>
                <b>Tóm tắt:</b> {aiAnalysis.summary}
              </div>
              <div style={{ marginTop: 6 }}>
                <b>Lời khuyên:</b> {aiAnalysis.advice}
              </div>
            </div>
          )}

          {aiPrompts.length > 0 && (
            <div style={{ fontSize: 13 }}>
              <b>Gợi ý để bắt đầu viết:</b>
              <ul style={{ marginTop: 4, paddingLeft: 18 }}>
                {aiPrompts.map((p, idx) => (
                  <li
                    key={idx}
                    style={{ cursor: 'pointer' }}
                    onClick={() =>
                      setContent((prev) => (prev ? prev + '\n' + p : p))
                    }
                  >
                    {p}
                  </li>
                ))}
              </ul>
              <div style={{ fontSize: 11, opacity: 0.7, marginTop: 4 }}>
                (Nhấn vào một gợi ý để chèn vào nội dung nhật ký)
              </div>
            </div>
          )}
        </section>
      )}

      {/* Danh sách nhật ký + phân trang */}
      {loading ? (
        <p>Đang tải nhật ký...</p>
      ) : journals.length === 0 ? (
        <p>Chưa có nhật ký nào. Hãy viết dòng đầu tiên của bạn hôm nay ✍️</p>
      ) : (
        <>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {currentJournals.map((j) => (
              <article
                key={j.id}
                style={{
                  padding: 16,
                  borderRadius: 14,
                  background: '#020617',
                  border: '1px solid rgba(148,163,184,0.25)',
                  boxShadow: '0 6px 20px rgba(0,0,0,0.35)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 6,
                    gap: 8,
                  }}
                >
                  <h3 style={{ fontSize: 18, fontWeight: 600 }}>
                    {j.is_pinned && <span style={{ marginRight: 6 }}>📌</span>}
                    {j.title}
                  </h3>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      fontSize: 12,
                      opacity: 0.8,
                    }}
                  >
                    <span>
                      {j.entry_date} • {j.mood || 'Không rõ tâm trạng'}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleEditClick(j)}
                      style={smallActionBtn('#38bdf8')}
                    >
                      Sửa
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteClick(j.id)}
                      style={smallActionBtn('#f97373')}
                    >
                      Xóa
                    </button>
                  </div>
                </div>
                <p
                  style={{
                    fontSize: 14,
                    marginBottom: 8,
                    whiteSpace: 'pre-line',
                  }}
                >
                  {j.content}
                </p>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: 12,
                  }}
                >
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {j.category && (
                      <span style={categoryChipStyle}>#{j.category}</span>
                    )}
                    {j.tags &&
                      j.tags.map((t) => (
                        <span key={t} style={tagChipStyle}>
                          #{t}
                        </span>
                      ))}
                  </div>
                  <div style={{ opacity: 0.6 }}>
                    {j.is_private ? '🔒 Private' : '🌐 Public'}
                  </div>
                </div>
              </article>
            ))}
          </div>

          {/* Thanh phân trang */}
          <div
            style={{
              marginTop: 16,
              display: 'flex',
              justifyContent: 'center',
              gap: 6,
              fontSize: 13,
            }}
          >
            <button
              type="button"
              onClick={() => handlePageChange(currentPageSafe - 1)}
              disabled={currentPageSafe === 1}
              style={pageBtnStyle(currentPageSafe === 1)}
            >
              «
            </button>

            {Array.from({ length: totalPages }).map((_, idx) => {
              const page = idx + 1;
              const active = page === currentPageSafe;
              return (
                <button
                  key={page}
                  type="button"
                  onClick={() => handlePageChange(page)}
                  style={pageNumberStyle(active)}
                >
                  {page}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => handlePageChange(currentPageSafe + 1)}
              disabled={currentPageSafe === totalPages}
              style={pageBtnStyle(currentPageSafe === totalPages)}
            >
              »
            </button>
          </div>
        </>
      )}
    </Layout>
  );
}

// ===== styles nhỏ cho đỡ lặp =====
const filterInputStyle = {
  width: '100%',
  padding: '6px 10px',
  borderRadius: 999,
  border: '1px solid #1f2937',
  background: '#020617',
  color: 'white',
  fontSize: 13,
};

const aiButtonStyle = {
  padding: '4px 10px',
  borderRadius: 999,
  border: '1px solid rgba(148,163,184,0.4)',
  background: '#020617',
  color: 'white',
  fontSize: 12,
  cursor: 'pointer',
};

const keywordChipStyle = {
  padding: '2px 8px',
  borderRadius: 999,
  background: 'rgba(56,189,248,0.15)',
  color: '#7dd3fc',
  marginRight: 4,
};

const categoryChipStyle = {
  padding: '2px 8px',
  borderRadius: 999,
  background: 'rgba(56,189,248,0.15)',
  color: '#7dd3fc',
};

const tagChipStyle = {
  padding: '2px 8px',
  borderRadius: 999,
  background: 'rgba(152, 115, 255, 0.17)',
  color: '#c4b5fd',
};

const smallActionBtn = (bg) => ({
  border: 'none',
  padding: '3px 8px',
  borderRadius: 999,
  fontSize: 11,
  cursor: 'pointer',
  background: bg,
  color: 'white',
});

const pageBtnStyle = (disabled) => ({
  borderRadius: 999,
  border: '1px solid rgba(148,163,184,0.5)',
  padding: '4px 10px',
  background: disabled ? '#020617' : '#020617',
  color: disabled ? '#6b7280' : '#e5e7eb',
  cursor: disabled ? 'default' : 'pointer',
});

const pageNumberStyle = (active) => ({
  borderRadius: 999,
  border: active
    ? '1px solid rgba(129,140,248,1)'
    : '1px solid rgba(148,163,184,0.5)',
  padding: '4px 10px',
  background: active
    ? 'linear-gradient(to right, #6366f1, #a855f7)'
    : '#020617',
  color: active ? 'white' : '#e5e7eb',
  cursor: 'pointer',
});

