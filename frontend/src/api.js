import axios from "axios";
import { getToken, logout } from "./utils/auth";
const API = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
  timeout: 10000,
});
API.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = "Bearer " + token;
  return config;
});
API.interceptors.response.use(
  (response) => response,
  (err) => {
    const token = getToken();
    if (
      token &&
      err.response?.status === 401 &&
      err.config?.headers?.Authorization === "Bearer " + token
    )
      logout();
    return Promise.reject(err);
  },
);
export default API;
