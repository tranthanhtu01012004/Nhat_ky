// src/context/AdminAuthContext.jsx
import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";

const AdminAuthContext = createContext(null);

// ✅ sửa đúng endpoint WS backend của bạn nếu khác
const WS_URL = "ws://127.0.0.1:8000/ws/admin/notify";

export function AdminAuthProvider({ children }) {
  const [adminToken, setAdminToken] = useState(null);
  const [loadingAdmin, setLoadingAdmin] = useState(true);

  // 🔔 Notifications realtime
  const [notifications, setNotifications] = useState([]); // newest first
  const [wsStatus, setWsStatus] = useState("disconnected"); // connected | disconnected | reconnecting | error

  const wsRef = useRef(null);
  const reconnectTimerRef = useRef(null);

  useEffect(() => {
    const saved = localStorage.getItem("admin_token");
    if (saved) setAdminToken(saved);
    setLoadingAdmin(false);
  }, []);

  const login = (token) => {
    localStorage.setItem("admin_token", token);
    setAdminToken(token);
  };

  const logout = () => {
    localStorage.removeItem("admin_token");
    setAdminToken(null);

    // đóng WS + reset notify
    try {
      if (wsRef.current) wsRef.current.close();
    } catch (e) {}
    wsRef.current = null;

    setNotifications([]);
    setWsStatus("disconnected");
  };

  const clearNotifications = () => setNotifications([]);

  const markAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
  };

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.is_read).length,
    [notifications]
  );

  // ✅ Connect WS when adminToken exists
  useEffect(() => {
    if (!adminToken) return;

    const connect = () => {
      // tránh mở nhiều kết nối
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) return;

      setWsStatus((prev) => (prev === "connected" ? "connected" : "reconnecting"));

      const ws = new WebSocket(`${WS_URL}?token=${encodeURIComponent(adminToken)}`);
      wsRef.current = ws;

      ws.onopen = () => {
        setWsStatus("connected");
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);

          // backend nên gửi dạng:
          // { type, title, message, meta, created_at }
          const notif = {
            id: data.id || `${Date.now()}-${Math.random().toString(16).slice(2)}`,
            type: data.type || "info",
            title: data.title || "Thông báo",
            message: data.message || "",
            meta: data.meta || {},
            created_at: data.created_at || new Date().toISOString(),
            is_read: false,
          };

          setNotifications((prev) => [notif, ...prev].slice(0, 80)); // giữ 80 cái
        } catch (e) {
          // message không phải JSON -> ignore
          console.warn("WS parse failed:", e);
        }
      };

      ws.onerror = () => {
        setWsStatus("error");
      };

      ws.onclose = () => {
        setWsStatus("disconnected");

        // auto reconnect
        if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = setTimeout(() => {
          if (adminToken) connect();
        }, 1500);
      };
    };

    connect();

    return () => {
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;

      try {
        if (wsRef.current) wsRef.current.close();
      } catch (e) {}
      wsRef.current = null;
      setWsStatus("disconnected");
    };
  }, [adminToken]);

  return (
    <AdminAuthContext.Provider
      value={{
        adminToken,
        loadingAdmin,
        login,
        logout,

        // 🔔 expose notify
        notifications,
        unreadCount,
        wsStatus,
        clearNotifications,
        markAllRead,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth() {
  return useContext(AdminAuthContext);
}
