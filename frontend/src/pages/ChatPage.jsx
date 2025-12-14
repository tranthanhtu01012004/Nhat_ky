// frontend/src/pages/ChatPage.jsx
import React, { useEffect, useState, useRef } from 'react';
import Layout from '../components/Layout';
import { useAuth } from '../context/AuthContext';

const API_URL = 'http://127.0.0.1:8000';

const PUBLIC_ROOM = {
  id: 'public',
  name: 'Phòng chat chung',
  is_private: false,
};
// useEffect(() => {
//   if (!token) return;

//   const ws = new WebSocket(`ws://127.0.0.1:8000/chat/ws/messages/${activeRoomId}`);

//   ws.onmessage = (event) => {
//     try {
//       const data = JSON.parse(event.data || '{}');
//       if (data.type === 'new_message' && data.message) {
//         setMessages((prev) => [...prev, data.message]);
//       }

//       // optional: cập nhật live khi edit/delete/react/pin
//       if (
//         ['edit_message', 'delete_message', 'react_message', 'pin_message'].includes(data.type) &&
//         data.message
//       ) {
//         setMessages((prev) => prev.map((m) => (m.id === data.message.id ? data.message : m)));
//       }
//     } catch (e) {}
//   };

//   const pingTimer = setInterval(() => {
//     if (ws.readyState === 1) ws.send('ping');
//   }, 25000);

//   return () => {
//     clearInterval(pingTimer);
//     try { ws.close(); } catch (e) {}
//   };
// }, [token, activeRoomId]);

// Helper build URL ảnh đầy đủ
const buildImageUrl = (rawUrl) => {
  if (!rawUrl) return '';
  // Nếu backend trả sẵn http/https thì dùng luôn
  if (rawUrl.startsWith('http://') || rawUrl.startsWith('https://')) {
    return rawUrl;
  }
  // Nếu là đường dẫn tương đối: /static/...
  return `${API_URL}${rawUrl}`;
};

export default function ChatPage() {
  const { token, user } = useAuth();

  const [rooms, setRooms] = useState([]);
  const [selectedRoom, setSelectedRoom] = useState(PUBLIC_ROOM);

  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [initialLoaded, setInitialLoaded] = useState(false);

  const [onlineUsers, setOnlineUsers] = useState([]);
  const [searchText, setSearchText] = useState('');
  const [pendingImageUrl, setPendingImageUrl] = useState(null);
  const [uploadingImg, setUploadingImg] = useState(false);

  const [replyingTo, setReplyingTo] = useState(null); // tin đang trả lời
  const [activeActionsMsgId, setActiveActionsMsgId] = useState(null); // msg đang mở menu

  const messagesEndRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const prevMsgCountRef = useRef(0);

  // ==== VIDEO / AUDIO CALL STATE/REF ====
  const [showCall, setShowCall] = useState(false);       // đang hiển thị panel gọi
  const [inCall, setInCall] = useState(false);           // đã join xong signaling
  const [callMode, setCallMode] = useState(null);        // 'video' | 'audio' | null

  // Video refs
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);

  // Audio refs (gọi thoại)
  const localAudioRef = useRef(null);
  const remoteAudioRef = useRef(null);

  // WebRTC & WS cho cuộc gọi
  const pcRef = useRef(null);
  const wsRef = useRef(null);

  // WebSocket riêng cho thông báo “cuộc gọi đến”
  const callNotifyWsRef = useRef(null);
  const [incomingCall, setIncomingCall] = useState(null); // { from, mode }

  const currentUserEmail = user?.email || 'me';
  const activeRoomId = selectedRoom?.id || 'public';

  // =========================
  // Helper gọi API chung
  // =========================
  const authFetch = async (url, options = {}) => {
    const headers = {
      ...(options.body instanceof FormData
        ? {}
        : { 'Content-Type': 'application/json' }),
      ...(options.headers || {}),
      Authorization: `Bearer ${token}`,
    };

    const res = await fetch(url, {
      ...options,
      headers,
    });
    return res;
  };

  // =========================
  // 1. Load danh sách phòng riêng
  // =========================
  const fetchRooms = async () => {
    if (!token) return;
    try {
      const res = await authFetch(`${API_URL}/chat/rooms`);
      if (!res.ok) {
        console.error('Fetch rooms failed', await res.text());
        return;
      }
      const data = await res.json();
      setRooms(data);
    } catch (err) {
      console.error('Error fetch rooms', err);
    }
  };

  const handleCreateRoom = async () => {
    if (!token) return;
    const defaultName = `Góc riêng của ${currentUserEmail}`;
    const name = window.prompt('Nhập tên phòng riêng:', defaultName);
    if (!name || !name.trim()) return;

    try {
      const res = await authFetch(`${API_URL}/chat/rooms`, {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          is_private: true,
          member_emails: [],
        }),
      });
      if (!res.ok) {
        console.error('Create room failed', await res.text());
        alert('Tạo phòng riêng thất bại');
        return;
      }
      const room = await res.json();
      setRooms((prev) => [...prev, room]);
      setSelectedRoom(room);
      if (room.join_code) {
        alert(`Tạo phòng thành công!\nMã tham gia: ${room.join_code}`);
      }
    } catch (err) {
      console.error('Create room error', err);
      alert('Tạo phòng riêng thất bại');
    }
  };

  const handleJoinRoomByCode = async () => {
    if (!token) return;
    const code = window.prompt('Nhập mã phòng (ví dụ: ABC123):');
    if (!code || !code.trim()) return;

    try {
      const res = await authFetch(`${API_URL}/chat/rooms/join`, {
        method: 'POST',
        body: JSON.stringify({ code: code.trim() }),
      });
      if (!res.ok) {
        console.error('Join room failed', await res.text());
        alert('Mã phòng không hợp lệ hoặc phòng không tồn tại');
        return;
      }
      const room = await res.json();
      setRooms((prev) => {
        const exists = prev.find((r) => r.id === room.id);
        if (exists) return prev;
        return [...prev, room];
      });
      setSelectedRoom(room);
      alert(`Bạn đã tham gia phòng: ${room.name}`);
    } catch (err) {
      console.error('Join room error', err);
      alert('Tham gia phòng thất bại');
    }
  };

  const handleDeleteRoom = async (room) => {
    if (!token) return;
    if (!window.confirm(`Xóa phòng "${room.name}"?`)) return;

    try {
      const res = await authFetch(`${API_URL}/chat/rooms/${room.id}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        console.error('Delete room failed', await res.text());
        alert('Không thể xóa phòng (có thể bạn không phải chủ phòng)');
        return;
      }
      setRooms((prev) => prev.filter((r) => r.id !== room.id));
      if (selectedRoom?.id === room.id) {
        setSelectedRoom(PUBLIC_ROOM);
      }
    } catch (err) {
      console.error('Delete room error', err);
      alert('Xóa phòng thất bại');
    }
  };

  // =========================
  // 2. LOAD HISTORY (theo phòng + search)
  // =========================
  const markAsRead = async () => {
    if (!token) return;
    try {
      await authFetch(`${API_URL}/chat/mark-read`, {
        method: 'POST',
        body: JSON.stringify({ room_id: activeRoomId }),
      });
    } catch (err) {
      console.error('mark read error', err);
    }
  };

  const fetchMessages = async (showLoading = false) => {
    if (!token) return;
    try {
      if (showLoading && !initialLoaded) {
        setLoading(true);
      }

      const params = new URLSearchParams();
      params.append('limit', '80');
      params.append('room_id', activeRoomId);
      if (searchText.trim()) params.append('q', searchText.trim());

      const res = await authFetch(
        `${API_URL}/chat/messages?` + params.toString()
      );
      if (!res.ok) {
        console.error('Fetch chat messages failed', await res.text());
        return;
      }
      const data = await res.json();
      setMessages(data);

      if (!initialLoaded) setInitialLoaded(true);
    } catch (err) {
      console.error('Error fetching chat messages', err);
    } finally {
      if (showLoading && !initialLoaded) {
        setLoading(false);
      }
      markAsRead();
    }
  };

  // =========================
  // 3. ONLINE + TYPING
  // =========================
  const heartbeatOnline = async () => {
    if (!token) return;
    try {
      await authFetch(`${API_URL}/chat/online`, {
        method: 'POST',
        body: JSON.stringify({ room_id: activeRoomId }),
      });
    } catch (err) {
      console.error('heartbeat error', err);
    }
  };

  const fetchOnlineUsers = async () => {
    if (!token) return;
    try {
      const params = new URLSearchParams();
      params.append('room_id', activeRoomId);

      const res = await authFetch(
        `${API_URL}/chat/online?` + params.toString()
      );
      if (!res.ok) return;
      const data = await res.json();
      setOnlineUsers(data);
    } catch (err) {
      console.error('error fetch online', err);
    }
  };

  const updateTypingState = async (isTyping) => {
    if (!token) return;
    try {
      await authFetch(`${API_URL}/chat/typing`, {
        method: 'POST',
        body: JSON.stringify({ is_typing: isTyping, room_id: activeRoomId }),
      });
    } catch (err) {
      console.error('typing error', err);
    }
  };

  // =========================
  // 4. EFFECT: load rooms 1 lần
  // =========================
  useEffect(() => {
    if (!token) return;
    fetchRooms();
  }, [token]);

  // =========================
  // 5. EFFECT: poll messages + online theo phòng
  // =========================
  useEffect(() => {
    if (!token) return;

    // đổi phòng: reset
    setInitialLoaded(false);
    setReplyingTo(null);
    setActiveActionsMsgId(null);

    fetchMessages(true);
    heartbeatOnline();
    fetchOnlineUsers();

    const msgTimer = setInterval(() => {
      fetchMessages();
    }, 4000);

    const onlineTimer = setInterval(() => {
      heartbeatOnline();
      fetchOnlineUsers();
    }, 8000);

    return () => {
      clearInterval(msgTimer);
      clearInterval(onlineTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, activeRoomId]);

  // =========================
  // 6. EFFECT: debounce search 0.5s
  // =========================
  useEffect(() => {
    if (!token) return;
    const t = setTimeout(() => {
      fetchMessages();
    }, 500);

    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchText, activeRoomId, token]);

  // =========================
  // 7. Scroll cuối khi có tin mới
  // =========================
  useEffect(() => {
    if (!messagesEndRef.current) return;

    if (messages.length > prevMsgCountRef.current) {
      messagesEndRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'end',
      });
    }

    prevMsgCountRef.current = messages.length;
  }, [messages]);

  // =========================
  // 8. GỬI TIN NHẮN
  // =========================
  const handleSend = async (e) => {
    e.preventDefault();
    if (!input.trim() && !pendingImageUrl) return;
    if (!token) {
      alert('Bạn cần đăng nhập lại.');
      return;
    }

    try {
      setSending(true);
      const res = await authFetch(`${API_URL}/chat/messages`, {
        method: 'POST',
        body: JSON.stringify({
          text: input.trim(),
          image_url: pendingImageUrl,
          room_id: activeRoomId,
          reply_to_id: replyingTo?.id || null,
        }),
      });

      if (!res.ok) {
        console.error('Send message failed', await res.text());
        alert('Gửi tin nhắn thất bại');
        return;
      }

      const newMsg = await res.json();
      setMessages((prev) => [...prev, newMsg]);
      setInput('');
      setPendingImageUrl(null);
      setReplyingTo(null);
      setActiveActionsMsgId(null);
      markAsRead();
    } catch (err) {
      console.error('Error sending message', err);
      alert('Gửi tin nhắn thất bại');
    } finally {
      setSending(false);
    }
  };

  // =========================
  // 9. XỬ LÝ INPUT + TYPING
  // =========================
  const handleInputChange = (e) => {
    const value = e.target.value;
    setInput(value);

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    updateTypingState(true);
    typingTimeoutRef.current = setTimeout(() => {
      updateTypingState(false);
    }, 1500);
  };

  // =========================
  // 10. UPLOAD ẢNH CHAT
  // =========================
  const handleSelectImage = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!token) {
      alert('Bạn cần đăng nhập lại');
      return;
    }

    const formData = new FormData();
    formData.append('file', file);

    try {
      setUploadingImg(true);
      const res = await authFetch(`${API_URL}/upload/chat-image`, {
        method: 'POST',
        body: formData,
      });

      if (!res.ok) {
        console.error('Upload image failed', await res.text());
        alert('Upload ảnh thất bại');
        return;
      }

      const data = await res.json();
      console.log('Upload image response:', data);

      const rawUrl = data.image_url || data.url || data.file_url;
      if (!rawUrl) {
        console.error('Upload API không trả về URL ảnh:', data);
        alert('Upload ảnh thất bại (không nhận được URL)');
        return;
      }

      const fullUrl = buildImageUrl(rawUrl);
      setPendingImageUrl(fullUrl);
    } catch (err) {
      console.error('Upload image error', err);
      alert('Upload ảnh thất bại');
    } finally {
      setUploadingImg(false);
      e.target.value = '';
    }
  };

  // =========================
  // 11. REACTION EMOJI
  // =========================
  const handleReact = async (msgId, emoji, e) => {
    if (e) e.stopPropagation();
    if (!token) return;
    try {
      const res = await authFetch(
        `${API_URL}/chat/messages/${msgId}/react`,
        {
          method: 'POST',
          body: JSON.stringify({ emoji }),
        }
      );
      if (!res.ok) {
        console.error('React failed', await res.text());
        return;
      }
      const updated = await res.json();
      setMessages((prev) =>
        prev.map((m) => (m.id === updated.id ? updated : m))
      );
    } catch (err) {
      console.error('React error', err);
    }
  };

  const handleReply = (msg, e) => {
    if (e) e.stopPropagation();
    setReplyingTo({
      id: msg.id,
      author_email: msg.author_email,
      text: msg.text,
    });
  };

  // =========================
  // 12. EDIT / DELETE / PIN
  // =========================
  const handleEdit = async (msg, e) => {
    if (e) e.stopPropagation();
    const newText = window.prompt('Sửa tin nhắn:', msg.text || '');
    if (newText === null) return;
    if (!newText.trim()) {
      alert('Nội dung không được trống');
      return;
    }
    try {
      const res = await authFetch(`${API_URL}/chat/messages/${msg.id}`, {
        method: 'PUT',
        body: JSON.stringify({ text: newText.trim() }),
      });
      if (!res.ok) {
        console.error('Edit failed', await res.text());
        alert('Sửa tin nhắn thất bại');
        return;
      }
      const updated = await res.json();
      setMessages((prev) =>
        prev.map((m) => (m.id === updated.id ? updated : m))
      );
    } catch (err) {
      console.error('Edit error', err);
      alert('Sửa tin nhắn thất bại');
    }
  };

  const handleDelete = async (msg, e) => {
    if (e) e.stopPropagation();
    if (!window.confirm('Thu hồi tin nhắn này?')) return;
    try {
      const res = await authFetch(`${API_URL}/chat/messages/${msg.id}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        console.error('Delete failed', await res.text());
        alert('Thu hồi tin nhắn thất bại');
        return;
      }
      const updated = await res.json();
      setMessages((prev) =>
        prev.map((m) => (m.id === updated.id ? updated : m))
      );
    } catch (err) {
      console.error('Delete error', err);
      alert('Thu hồi tin nhắn thất bại');
    }
  };

  const handlePin = async (msg, e) => {
    if (e) e.stopPropagation();
    try {
      const res = await authFetch(
        `${API_URL}/chat/messages/${msg.id}/pin`,
        {
          method: 'POST',
        }
      );
      if (!res.ok) {
        console.error('Pin failed', await res.text());
        alert('Ghim tin nhắn thất bại');
        return;
      }
      const updated = await res.json();
      setMessages((prev) =>
        prev.map((m) => (m.id === updated.id ? updated : m))
      );
    } catch (err) {
      console.error('Pin error', err);
      alert('Ghim tin nhắn thất bại');
    }
  };

  const handleClearMessages = async () => {
    if (!token) return;
    if (!window.confirm('Xóa toàn bộ tin nhắn của phòng này?')) return;

    try {
      const res = await authFetch(
        `${API_URL}/chat/messages?room_id=${activeRoomId}`,
        { method: 'DELETE' }
      );

      if (!res.ok) {
        console.error('Clear history failed', await res.text());
        alert('Xóa lịch sử thất bại');
        return;
      }

      setMessages([]);
    } catch (err) {
      console.error('Clear history error', err);
      alert('Xóa lịch sử thất bại');
    }
  };

  // =========================
  // 13. VIDEO / AUDIO CALL: HELPER
  // =========================
  const closeCall = () => {
    setInCall(false);
    setShowCall(false);
    setCallMode(null);
    setIncomingCall(null);

    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }

    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }

    // Dừng tất cả stream local
    if (localVideoRef.current && localVideoRef.current.srcObject) {
      localVideoRef.current.srcObject.getTracks().forEach((t) => t.stop());
      localVideoRef.current.srcObject = null;
    }
    if (localAudioRef.current && localAudioRef.current.srcObject) {
      localAudioRef.current.srcObject.getTracks().forEach((t) => t.stop());
      localAudioRef.current.srcObject = null;
    }

    // Xóa remote
    if (remoteVideoRef.current && remoteVideoRef.current.srcObject) {
      remoteVideoRef.current.srcObject = null;
    }
    if (remoteAudioRef.current && remoteAudioRef.current.srcObject) {
      remoteAudioRef.current.srcObject = null;
    }
  };

  const setupWebRTC = async (mode) => {
    const isVideo = mode === 'video';

    const pc = new RTCPeerConnection({
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
    });
    pcRef.current = pc;

    pc.onicecandidate = (event) => {
      if (event.candidate && wsRef.current) {
        wsRef.current.send(
          JSON.stringify({
            type: 'candidate',
            candidate: event.candidate,
          })
        );
      }
    };

    pc.ontrack = (event) => {
      if (isVideo) {
        if (remoteVideoRef.current) {
          remoteVideoRef.current.srcObject = event.streams[0];
        }
      } else {
        if (remoteAudioRef.current) {
          remoteAudioRef.current.srcObject = event.streams[0];
        }
      }
    };

    // Lấy camera + micro (video) hoặc chỉ micro (audio)
    const constraints = isVideo
      ? { video: true, audio: true }
      : { video: false, audio: true };

    const stream = await navigator.mediaDevices.getUserMedia(constraints);

    if (isVideo) {
      if (localVideoRef.current) localVideoRef.current.srcObject = stream;
    } else {
      if (localAudioRef.current) localAudioRef.current.srcObject = stream;
    }

    stream.getTracks().forEach((track) => pc.addTrack(track, stream));

    // Kết nối WebSocket cho tín hiệu
    const ws = new WebSocket(
      `ws://127.0.0.1:8000/ws/${isVideo ? 'video' : 'audio'}/${activeRoomId}`
    );
    wsRef.current = ws;

    ws.onclose = () => {
      closeCall();
    };

    ws.onerror = (err) => {
      console.error('Call WS error', err);
      closeCall();
    };

    ws.onmessage = async (event) => {
      const data = JSON.parse(event.data || '{}');
      const pcCurrent = pcRef.current;
      if (!pcCurrent) return;

      try {
        if (data.type === 'info') {
          // Nếu mình là người đầu tiên trong phòng => tạo offer
          if (data.count === 1) {
            const offer = await pcCurrent.createOffer();
            await pcCurrent.setLocalDescription(offer);
            ws.send(JSON.stringify({ type: 'offer', offer }));
          }
        } else if (data.type === 'offer') {
          await pcCurrent.setRemoteDescription(
            new RTCSessionDescription(data.offer)
          );
          const answer = await pcCurrent.createAnswer();
          await pcCurrent.setLocalDescription(answer);
          ws.send(JSON.stringify({ type: 'answer', answer }));
        } else if (data.type === 'answer') {
          await pcCurrent.setRemoteDescription(
            new RTCSessionDescription(data.answer)
          );
        } else if (data.type === 'candidate' && data.candidate) {
          await pcCurrent.addIceCandidate(
            new RTCIceCandidate(data.candidate)
          );
        } else if (data.type === 'hangup') {
          closeCall();
        }
      } catch (err) {
        console.error('WebRTC signal error', err);
      }
    };

    ws.onopen = () => {
      setInCall(true);
    };
  };

  // mode: 'video' | 'audio'
  const handleStartCall = async (mode = 'video') => {
    if (!token) {
      alert('Bạn cần đăng nhập lại.');
      return;
    }

    // GỬI TÍN HIỆU "ĐANG GỌI" CHO MỌI NGƯỜI TRONG PHÒNG (chuông)
    if (callNotifyWsRef.current && callNotifyWsRef.current.readyState === 1) {
      try {
        callNotifyWsRef.current.send(
          JSON.stringify({
            type: 'incoming_call',
            from: currentUserEmail,
            call_mode: mode, // 'video' | 'audio'
          })
        );
      } catch (e) {
        console.error('send incoming_call error', e);
      }
    }

    try {
      setCallMode(mode);
      setShowCall(true);
      await setupWebRTC(mode);
    } catch (err) {
      console.error('Error start call', err);
      alert(
        'Không khởi tạo được cuộc gọi: ' +
        (err?.message || 'Lỗi truy cập microphone/camera')
      );
      closeCall();
    }
  };

  const handleHangup = () => {
    if (wsRef.current) {
      try {
        wsRef.current.send(JSON.stringify({ type: 'hangup' }));
      } catch (e) {
        console.error('Error send hangup', e);
      }
    }
    closeCall();
  };

  // =========================
  // 14. WebSocket thông báo CUỘC GỌI (chuông như Zalo)
  // =========================
  useEffect(() => {
    if (!token) return;

    // Đóng WS cũ nếu có
    if (callNotifyWsRef.current) {
      try {
        callNotifyWsRef.current.close();
      } catch (e) { }
      callNotifyWsRef.current = null;
    }

    const ws = new WebSocket(
      `ws://127.0.0.1:8000/ws/call-notify/${activeRoomId}`
    );
    callNotifyWsRef.current = ws;

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data || '{}');

        if (data.type === 'incoming_call') {
          // Bỏ qua nếu chính mình gửi
          if (data.from === currentUserEmail) return;

          // Nếu đang trong call rồi thì không cần báo
          if (showCall && inCall) return;

          setIncomingCall({
            from: data.from || 'Người gọi',
            mode: data.call_mode || 'video',
          });
        }
      } catch (err) {
        console.error('call-notify parse error', err);
      }
    };

    ws.onclose = () => {
      if (callNotifyWsRef.current === ws) {
        callNotifyWsRef.current = null;
      }
    };

    ws.onerror = (err) => {
      console.error('call-notify ws error', err);
    };

    return () => {
      try {
        ws.close();
      } catch (e) { }
    };
  }, [token, activeRoomId, currentUserEmail, showCall, inCall]);

  // =========================
  // Render
  // =========================
  const typingUsers = onlineUsers.filter(
    (u) => u.email !== currentUserEmail && u.is_typing
  );

  const privateRooms = rooms;
  const isPublic = activeRoomId === 'public';

  return (
    <Layout>
      <div style={{ display: 'flex', height: 'calc(100vh - 140px)', gap: 16 }}>
        {/* Cột trái: danh sách phòng */}
        {/* ---- SIDEBAR START ---- */}
        <div
          style={{
            width: 280,
            background: '#020617',
            borderRadius: 16,
            padding: 16,
            boxShadow: '0 10px 30px rgba(0,0,0,0.45)',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 8 }}>
            💬 Phòng chat
          </h2>

          <div
            style={{
              marginBottom: 10,
              fontSize: 13,
              padding: 10,
              borderRadius: 12,
              background:
                'linear-gradient(135deg, rgba(59,130,246,0.2), rgba(168,85,247,0.2))',
            }}
          >
            <div style={{ marginBottom: 4 }}>
              👤 <b>{currentUserEmail}</b>
            </div>
            <div style={{ opacity: 0.8, fontSize: 12 }}>
              Hãy chia sẻ cảm xúc mỗi ngày 💜
            </div>
          </div>

          <div
            onClick={() => setSelectedRoom(PUBLIC_ROOM)}
            style={{
              padding: 10,
              borderRadius: 12,
              marginBottom: 10,
              cursor: 'pointer',
              background:
                activeRoomId === 'public'
                  ? 'rgba(59,130,246,0.2)'
                  : 'rgba(15,23,42,0.9)',
            }}
          >
            <div style={{ fontSize: 13, fontWeight: 600 }}>
              🫶 Phòng chat chung
            </div>
            <div style={{ fontSize: 12, opacity: 0.75 }}>
              Nơi mọi người chia sẻ và động viên nhau
            </div>
          </div>

          <div
            style={{
              marginTop: 8,
              marginBottom: 6,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: 13,
              fontWeight: 600,
            }}
          >
            <span>🔒 Phòng riêng của bạn</span>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                onClick={handleCreateRoom}
                style={{
                  fontSize: 11,
                  padding: '2px 8px',
                  borderRadius: 999,
                  border: 'none',
                  background: 'rgba(34,197,94,0.25)',
                  color: '#bbf7d0',
                  cursor: 'pointer',
                }}
              >
                + Tạo
              </button>
              <button
                type="button"
                onClick={handleJoinRoomByCode}
                style={{
                  fontSize: 11,
                  padding: '2px 8px',
                  borderRadius: 999,
                  border: 'none',
                  background: 'rgba(59,130,246,0.25)',
                  color: '#bfdbfe',
                  cursor: 'pointer',
                }}
              >
                Nhập mã
              </button>
            </div>
          </div>

          <div
            style={{
              padding: 8,
              borderRadius: 12,
              background: 'rgba(15,23,42,0.9)',
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              overflowY: 'auto',
            }}
          >
            {privateRooms.length === 0 ? (
              <div
                style={{
                  fontSize: 12,
                  opacity: 0.7,
                }}
              >
                Bạn chưa có phòng riêng nào. Hãy tạo một góc nhỏ cho riêng mình
                ✨
              </div>
            ) : (
              privateRooms.map((room) => (
                <div
                  key={room.id}
                  style={{
                    padding: 8,
                    borderRadius: 10,
                    marginBottom: 6,
                    cursor: 'pointer',
                    background:
                      activeRoomId === room.id
                        ? 'rgba(34,197,94,0.25)'
                        : 'rgba(15,23,42,0.8)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <div
                    onClick={() => setSelectedRoom(room)}
                    style={{ flex: 1 }}
                  >
                    <div
                      style={{
                        fontSize: 13,
                        fontWeight: 600,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {room.name}
                    </div>
                    <div style={{ fontSize: 11, opacity: 0.7 }}>
                      Thành viên:{' '}
                      {room.member_count ?? room.member_emails.length}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteRoom(room)}
                    title="Xóa phòng"
                    style={{
                      border: 'none',
                      background: 'transparent',
                      color: '#fecaca',
                      cursor: 'pointer',
                      fontSize: 14,
                    }}
                  >
                    🗑
                  </button>
                </div>
              ))
            )}
          </div>

          <div
            style={{
              marginTop: 10,
              fontSize: 12,
              opacity: 0.65,
              borderTop: '1px solid rgba(148,163,184,0.35)',
              paddingTop: 10,
            }}
          >
            Tip: Phòng riêng là nơi bạn có thể tâm sự nhiều hơn.
            <br />
            Đừng chia sẻ thông tin quá nhạy cảm nhé 💙
          </div>
        </div>
        {/* ---- SIDEBAR END ---- */}

        {/* Cột phải: khung chat */}
        <div
          style={{
            flex: 1,
            background: '#020617',
            borderRadius: 16,
            padding: 16,
            boxShadow: '0 10px 30px rgba(0,0,0,0.45)',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          {/* Header + search */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              marginBottom: 8,
              gap: 8,
              alignItems: 'center',
            }}
          >
            <div>
              <h2 style={{ fontSize: 18, fontWeight: 600 }}>
                Tin nhắn ·{' '}
                {isPublic
                  ? 'Phòng chat chung'
                  : selectedRoom?.name || 'Phòng riêng'}
              </h2>
              {!isPublic && selectedRoom?.join_code && (
                <div
                  style={{
                    fontSize: 12,
                    opacity: 0.8,
                    marginTop: 2,
                  }}
                >
                  Mã tham gia:{' '}
                  <span style={{ fontFamily: 'monospace' }}>
                    {selectedRoom.join_code}
                  </span>
                </div>
              )}
              {typingUsers.length > 0 && (
                <div style={{ fontSize: 12, opacity: 0.8 }}>
                  {typingUsers[0].email} đang gõ...
                </div>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Tìm trong chat..."
                style={{
                  padding: '6px 10px',
                  borderRadius: 999,
                  border: '1px solid #1f2937',
                  background: '#020617',
                  color: 'white',
                  fontSize: 12,
                  width: 220,
                }}
              />
              {loading && (
                <span style={{ fontSize: 12, opacity: 0.7 }}>Đang tải...</span>
              )}

              {/* Nút gọi thoại (audio only) */}
              <button
                type="button"
                onClick={() => handleStartCall('audio')}
                style={{
                  padding: '4px 10px',
                  borderRadius: 999,
                  border: 'none',
                  background: 'rgba(34,197,94,0.25)',
                  color: '#bbf7d0',
                  fontSize: 11,
                  cursor: 'pointer',
                }}
              >
                📞 Gọi thoại
              </button>

              {/* Nút gọi video */}
              <button
                type="button"
                onClick={() => handleStartCall('video')}
                style={{
                  padding: '4px 10px',
                  borderRadius: 999,
                  border: 'none',
                  background: 'rgba(56,189,248,0.25)',
                  color: '#e0f2fe',
                  fontSize: 11,
                  cursor: 'pointer',
                }}
              >
                📹 Gọi video
              </button>

              {isPublic && (
                <button
                  type="button"
                  onClick={handleClearMessages}
                  style={{
                    padding: '4px 10px',
                    borderRadius: 999,
                    border: 'none',
                    background: 'rgba(239,68,68,0.25)',
                    color: '#fecaca',
                    fontSize: 11,
                    cursor: 'pointer',
                  }}
                >
                  Xóa lịch sử
                </button>
              )}
            </div>
          </div>

          {/* Danh sách tin nhắn */}
          <div
            style={{
              flex: 1,
              overflowY: 'auto',
              padding: 8,
              borderRadius: 12,
              border: '1px solid rgba(30,64,175,0.5)',
              background:
                'radial-gradient(circle at top left, rgba(59,130,246,0.13), transparent 60%), #020617',
            }}
            onClick={() => setActiveActionsMsgId(null)} // click nền tắt menu
          >
            {messages.length === 0 ? (
              <div
                style={{
                  textAlign: 'center',
                  marginTop: 32,
                  opacity: 0.7,
                  fontSize: 13,
                }}
              >
                Chưa có tin nhắn nào. Hãy là người mở lời trước nhé ✨
              </div>
            ) : (
              messages.map((msg) => {
                const isMe = msg.author_email === currentUserEmail;
                const reactions = msg.reactions || {};
                const replyTo = msg.reply_to;

                const isActive = activeActionsMsgId === msg.id;

                return (
                  <div
                    key={msg.id}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: isMe ? 'flex-end' : 'flex-start',
                      marginBottom: 8,
                    }}
                  >
                    {/* Bong bóng tin nhắn */}
                    <div
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveActionsMsgId((prev) =>
                          prev === msg.id ? null : msg.id
                        );
                      }}
                      style={{
                        maxWidth: '70%',
                        padding: '6px 10px',
                        borderRadius: 12,
                        background: isMe
                          ? 'linear-gradient(135deg, #6366f1, #a855f7)'
                          : 'rgba(15,23,42,0.85)',
                        color: 'white',
                        fontSize: 13,
                        position: 'relative',
                        cursor: 'pointer',
                        boxShadow: isActive
                          ? '0 0 0 1px rgba(94,234,212,0.7)'
                          : 'none',
                      }}
                    >
                      {msg.is_pinned && (
                        <span
                          style={{
                            position: 'absolute',
                            top: -10,
                            right: isMe ? 0 : 'auto',
                            left: isMe ? 'auto' : 0,
                            fontSize: 14,
                          }}
                        >
                          📌
                        </span>
                      )}

                      {!isMe && (
                        <div
                          style={{
                            fontSize: 11,
                            opacity: 0.7,
                            marginBottom: 2,
                          }}
                        >
                          {msg.author_email || 'Người dùng'}
                        </div>
                      )}

                      {/* ô quote trả lời */}
                      {replyTo && (
                        <div
                          style={{
                            borderRadius: 8,
                            padding: '4px 6px',
                            background: 'rgba(15,23,42,0.7)',
                            fontSize: 11,
                            marginBottom: 4,
                          }}
                        >
                          <div
                            style={{
                              opacity: 0.8,
                              marginBottom: 2,
                            }}
                          >
                            Trả lời{' '}
                            <b>{replyTo.author_email || 'Người dùng'}</b>
                          </div>
                          <div
                            style={{
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              opacity: 0.9,
                            }}
                          >
                            {replyTo.text || 'Tin nhắn'}
                          </div>
                        </div>
                      )}

                      <div style={{ whiteSpace: 'pre-line' }}>{msg.text}</div>

                      {msg.image_url && (
                        <div style={{ marginTop: 6 }}>
                          <img
                            src={buildImageUrl(msg.image_url)}
                            alt="chat"
                            style={{
                              maxWidth: '100%',
                              borderRadius: 10,
                              border: '1px solid rgba(148,163,184,0.4)',
                            }}
                          />
                        </div>
                      )}

                      {msg.created_at && (
                        <div
                          style={{
                            marginTop: 2,
                            fontSize: 10,
                            opacity: 0.65,
                            textAlign: 'right',
                          }}
                        >
                          {new Date(msg.created_at).toLocaleTimeString('vi-VN', {
                            timeZone: 'Asia/Ho_Chi_Minh',
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                          }
                        </div>
                      )}

                      {/* hiển thị tổng reaction nhỏ phía dưới */}
                      <div
                        style={{
                          marginTop: 2,
                          fontSize: 11,
                          opacity: 0.85,
                          textAlign: 'right',
                        }}
                      >
                        {Object.keys(reactions).map((emo) => {
                          const count = reactions[emo]?.length || 0;
                          if (!count) return null;
                          return (
                            <span key={emo} style={{ marginLeft: 4 }}>
                              {emo} {count}
                            </span>
                          );
                        })}
                      </div>
                    </div>

                    {/* Thanh action kiểu Zalo: hiện khi click vào bong bóng */}
                    {isActive && (
                      <div
                        style={{
                          marginTop: 4,
                          display: 'flex',
                          alignItems: 'center',
                          gap: 6,
                          fontSize: 12,
                          padding: '4px 8px',
                          borderRadius: 999,
                          background: 'rgba(15,23,42,0.9)',
                        }}
                      >
                        {/* các emoji */}
                        {['👍', '❤️', '😊'].map((emo) => (
                          <button
                            key={emo}
                            type="button"
                            onClick={(e) => handleReact(msg.id, emo, e)}
                            style={{
                              border: 'none',
                              borderRadius: '50%',
                              width: 26,
                              height: 26,
                              cursor: 'pointer',
                              background: 'rgba(30,64,175,0.8)',
                              color: 'white',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            {emo}
                          </button>
                        ))}

                        <span
                          style={{
                            width: 1,
                            height: 20,
                            background: 'rgba(148,163,184,0.5)',
                            margin: '0 4px',
                          }}
                        />

                        <button
                          type="button"
                          onClick={(e) => handleReply(msg, e)}
                          style={{
                            border: 'none',
                            background: 'transparent',
                            color: '#e5e7eb',
                            cursor: 'pointer',
                          }}
                        >
                          Trả lời
                        </button>

                        {isMe && (
                          <>
                            <button
                              type="button"
                              onClick={(e) => handleEdit(msg, e)}
                              style={{
                                border: 'none',
                                background: 'transparent',
                                color: '#e5e7eb',
                                cursor: 'pointer',
                              }}
                            >
                              Sửa
                            </button>
                            <button
                              type="button"
                              onClick={(e) => handleDelete(msg, e)}
                              style={{
                                border: 'none',
                                background: 'transparent',
                                color: '#fecaca',
                                cursor: 'pointer',
                              }}
                            >
                              Thu hồi
                            </button>
                            <button
                              type="button"
                              onClick={(e) => handlePin(msg, e)}
                              style={{
                                border: 'none',
                                background: 'transparent',
                                color: '#facc15',
                                cursor: 'pointer',
                              }}
                            >
                              Ghim
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* PANEL VIDEO CALL */}
          {showCall && callMode === 'video' && (
            <div
              style={{
                marginTop: 8,
                marginBottom: 8,
                padding: 8,
                borderRadius: 12,
                border: '1px solid #1f2937',
                background: 'rgba(15,23,42,0.9)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 6,
                }}
              >
                <span style={{ fontSize: 13 }}>
                  Cuộc gọi video trong phòng này
                </span>
                <button
                  type="button"
                  onClick={handleHangup}
                  style={{
                    padding: '4px 10px',
                    borderRadius: 999,
                    border: 'none',
                    background: 'rgba(239,68,68,0.25)',
                    color: '#fecaca',
                    fontSize: 11,
                    cursor: 'pointer',
                  }}
                >
                  Kết thúc
                </button>
              </div>

              <div style={{ display: 'flex', gap: 8 }}>
                <video
                  ref={localVideoRef}
                  autoPlay
                  muted
                  playsInline
                  style={{
                    flex: 1,
                    borderRadius: 12,
                    background: 'black',
                    minHeight: 160,
                  }}
                />
                <video
                  ref={remoteVideoRef}
                  autoPlay
                  playsInline
                  style={{
                    flex: 1,
                    borderRadius: 12,
                    background: 'black',
                    minHeight: 160,
                  }}
                />
              </div>

              {!inCall && (
                <div
                  style={{
                    marginTop: 4,
                    fontSize: 11,
                    opacity: 0.7,
                  }}
                >
                  Đang khởi tạo cuộc gọi...
                </div>
              )}
            </div>
          )}

          {/* PANEL GỌI THOẠI (audio only) */}
          {showCall && callMode === 'audio' && (
            <div
              style={{
                marginTop: 8,
                marginBottom: 8,
                padding: 10,
                borderRadius: 12,
                border: '1px solid #1f2937',
                background: 'rgba(15,23,42,0.9)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 6,
                }}
              >
                <span style={{ fontSize: 13 }}>
                  📞 Cuộc gọi thoại trong phòng này
                </span>
                <button
                  type="button"
                  onClick={handleHangup}
                  style={{
                    padding: '4px 10px',
                    borderRadius: 999,
                    border: 'none',
                    background: 'rgba(239,68,68,0.25)',
                    color: '#fecaca',
                    fontSize: 11,
                    cursor: 'pointer',
                  }}
                >
                  Kết thúc
                </button>
              </div>

              <div
                style={{
                  display: 'flex',
                  gap: 12,
                  alignItems: 'center',
                }}
              >
                <div
                  style={{
                    width: 72,
                    height: 72,
                    borderRadius: '999px',
                    background:
                      'radial-gradient(circle at 30% 30%, #22c55e, #16a34a)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 32,
                  }}
                >
                  📞
                </div>
                <div style={{ flex: 1 }}>
                  <div
                    style={{
                      fontSize: 14,
                      fontWeight: 600,
                      marginBottom: 4,
                    }}
                  >
                    Đang kết nối cuộc gọi thoại...
                  </div>
                  <div style={{ fontSize: 12, opacity: 0.8 }}>
                    Bạn có thể tiếp tục chat text trong lúc nói chuyện.
                  </div>
                  {!inCall && (
                    <div
                      style={{
                        marginTop: 4,
                        fontSize: 11,
                        opacity: 0.7,
                      }}
                    >
                      Đang khởi tạo kết nối...
                    </div>
                  )}
                </div>
              </div>

              {/* audio element ẩn để phát âm thanh */}
              <audio ref={localAudioRef} autoPlay muted />
              <audio ref={remoteAudioRef} autoPlay />
            </div>
          )}

          {/* POPUP CUỘC GỌI ĐẾN */}
          {incomingCall && !showCall && (
            <div
              style={{
                position: 'fixed',
                right: 24,
                bottom: 120,
                zIndex: 50,
                background: 'rgba(15,23,42,0.95)',
                borderRadius: 16,
                padding: '10px 14px',
                boxShadow: '0 10px 30px rgba(0,0,0,0.6)',
                border: '1px solid rgba(59,130,246,0.6)',
                minWidth: 260,
              }}
            >
              <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 4 }}>
                {incomingCall.mode === 'audio'
                  ? '📞 Cuộc gọi thoại đến'
                  : '📹 Cuộc gọi video đến'}
              </div>
              <div
                style={{
                  fontSize: 13,
                  marginBottom: 8,
                  opacity: 0.9,
                }}
              >
                {incomingCall.from}{' '}
                {incomingCall.mode === 'audio'
                  ? 'đang gọi thoại cho bạn...'
                  : 'đang gọi video cho bạn...'}
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'flex-end',
                  gap: 8,
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    // TỪ CHỐI
                    setIncomingCall(null);
                  }}
                  style={{
                    padding: '4px 10px',
                    borderRadius: 999,
                    border: 'none',
                    background: 'rgba(148,163,184,0.2)',
                    color: '#e5e7eb',
                    fontSize: 12,
                    cursor: 'pointer',
                  }}
                >
                  Từ chối
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    // CHẤP NHẬN: ẩn popup + join call đúng mode
                    const mode = incomingCall.mode || 'video';
                    setIncomingCall(null);
                    await handleStartCall(mode);
                  }}
                  style={{
                    padding: '4px 10px',
                    borderRadius: 999,
                    border: 'none',
                    background:
                      'linear-gradient(135deg, #22c55e, #16a34a)',
                    color: 'white',
                    fontSize: 12,
                    cursor: 'pointer',
                  }}
                >
                  Chấp nhận
                </button>
              </div>
            </div>
          )}

          {/* ô hiển thị đang trả lời giống Zalo */}
          {replyingTo && (
            <div
              style={{
                marginTop: 6,
                marginBottom: 4,
                padding: '6px 10px',
                borderRadius: 10,
                background: 'rgba(15,23,42,0.9)',
                fontSize: 12,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <span>
                  Đang trả lời{' '}
                  <b>{replyingTo.author_email || 'Người dùng'}</b>
                </span>
                <button
                  type="button"
                  onClick={() => setReplyingTo(null)}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: '#fecaca',
                    cursor: 'pointer',
                    fontSize: 14,
                  }}
                >
                  ✕
                </button>
              </div>
              <div
                style={{
                  marginTop: 4,
                  opacity: 0.8,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {replyingTo.text || 'Tin nhắn'}
              </div>
            </div>
          )}

          {/* Ô nhập tin nhắn */}
          <form
            onSubmit={handleSend}
            style={{
              marginTop: 10,
              display: 'flex',
              gap: 8,
              alignItems: 'center',
            }}
          >
            <label
              style={{
                padding: '6px 10px',
                borderRadius: 999,
                border: '1px solid #1f2937',
                background: '#020617',
                color: 'white',
                fontSize: 13,
                cursor: 'pointer',
              }}
            >
              📷
              <input
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={handleSelectImage}
              />
            </label>

            <input
              type="text"
              value={input}
              onChange={handleInputChange}
              placeholder="Nhắn gì đó để chia sẻ cảm xúc hôm nay..."
              style={{
                flex: 1,
                padding: '8px 12px',
                borderRadius: 999,
                border: '1px solid #1f2937',
                background: '#020617',
                color: 'white',
                fontSize: 13,
              }}
            />

            <button
              type="submit"
              disabled={sending || (!input.trim() && !pendingImageUrl)}
              style={{
                padding: '8px 16px',
                borderRadius: 999,
                border: 'none',
                background: 'linear-gradient(135deg, #4f46e5, #8b5cf6)',
                color: 'white',
                fontWeight: 600,
                fontSize: 13,
                cursor: sending ? 'default' : 'pointer',
                opacity: sending ? 0.7 : 1,
              }}
            >
              {sending ? 'Đang gửi...' : 'Gửi'}
            </button>
          </form>

          {/* preview ảnh nếu có */}
          {pendingImageUrl && (
            <div
              style={{
                marginTop: 6,
                fontSize: 12,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              {uploadingImg ? (
                <span>Đang upload ảnh...</span>
              ) : (
                <>
                  <span>Ảnh sẽ gửi kèm:</span>
                  <img
                    src={pendingImageUrl}
                    alt="preview"
                    style={{ height: 40, borderRadius: 8 }}
                  />
                  <button
                    type="button"
                    onClick={() => setPendingImageUrl(null)}
                    style={{
                      border: 'none',
                      background: 'transparent',
                      color: '#fecaca',
                      cursor: 'pointer',
                    }}
                  >
                    Hủy
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
