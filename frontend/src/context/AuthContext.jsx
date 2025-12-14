import React, { createContext, useContext, useEffect, useState } from 'react';
import authApi from '../api/authApi';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem('token') || '');
  const [user, setUser] = useState(null);
  const [loadingUser, setLoadingUser] = useState(!!token);

  useEffect(() => {
    if (!token) {
      setLoadingUser(false);
      return;
    }
    const fetchMe = async () => {
      try {
        const me = await authApi.getMe(token);
        setUser(me);
      } catch (error) {
        console.error(error);
        setToken('');
        localStorage.removeItem('token');
      } finally {
        setLoadingUser(false);
      }
    };
    fetchMe();
  }, [token]);

  const login = async (email, password) => {
    const { access_token } = await authApi.login(email, password);
    setToken(access_token);
    localStorage.setItem('token', access_token);
    const me = await authApi.getMe(access_token);
    setUser(me);
  };

  const register = async (data) => {
    await authApi.register(data);
  };

  const logout = () => {
    setToken('');
    setUser(null);
    localStorage.removeItem('token');
  };

  return (
    <AuthContext.Provider value={{ token, user, login, register, logout, loadingUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
