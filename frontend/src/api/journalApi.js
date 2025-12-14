import axiosClient from './axiosClient';

const journalApi = {
  getAll: async (token, params = {}) => {
    const res = await axiosClient.get('/journals', {
      params,
      headers: { Authorization: `Bearer ${token}` }
    });
    return res.data;
  },
  create: async (token, data) => {
    const res = await axiosClient.post('/journals', data, {
      headers: { Authorization: `Bearer ${token}` }
    });
    return res.data;
  },
  update: async (token, id, data) => {
    const res = await axiosClient.put(`/journals/${id}`, data, {
      headers: { Authorization: `Bearer ${token}` }
    });
    return res.data;
  },
  remove: async (token, id) => {
    const res = await axiosClient.delete(`/journals/${id}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    return res.data;
  },
  moodStats: async (token) => {
    const res = await axiosClient.get('/journals/stats/mood', {
      headers: { Authorization: `Bearer ${token}` }
    });
    return res.data;
  }
};

export default journalApi;
