import axios from "axios";
import { API_URL } from "../config";

const api = axios.create({
  baseURL: API_URL,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

api.interceptors.response.use((response) => response, (error) => {
  if (error.response?.status === 401 && localStorage.getItem("token")) {
    window.dispatchEvent(new Event("auth:unauthorized"));
  }
  return Promise.reject(error);
});

export default api;

export const fetchFeedPage = ({ cursor, limit = 10, signal } = {}) => api.get("/posts", {
  params: { limit, ...(cursor ? { cursor } : {}) },
  signal,
});
