import axiosClient from './axiosClient';
import axios from 'axios';

const authApi = {
  register: async ({ email, password, full_name }) => {
    const res = await axiosClient.post('/auth/register', { email, password, full_name });
    return res.data;
  },
  login: async (email, password) => {
    const params = new URLSearchParams();
    params.append('username', email);
    params.append('password', password);
    const res = await axios.post('http://localhost:8000/auth/login', params, {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
    });
    return res.data;
  },
  getMe: async (token) => {
    const res = await axiosClient.get('/auth/me', {
      headers: { Authorization: `Bearer ${token}` }
    });
    return res.data;
  }
};

export default authApi;
