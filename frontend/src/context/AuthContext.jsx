import { createContext, useContext, useState, useEffect, useMemo } from "react";
import axios from "axios";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user,  setUser]  = useState(null);
  const [role,  setRole]  = useState(null);
  const [token, setToken] = useState(null);

  // Restore session from sessionStorage on mount
  useEffect(() => {
    const saved = sessionStorage.getItem("auth");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setUser(parsed.user);
        setRole(parsed.role);
        setToken(parsed.token);
      } catch { /* ignore corrupt data */ }
    }
  }, []);

  // Authenticated axios instance
  const api = useMemo(() => {
    const instance = axios.create({ baseURL: "http://localhost:8000" });

    instance.interceptors.request.use((config) => {
      const saved = sessionStorage.getItem("auth");
      if (saved) {
        try {
          const { token: t } = JSON.parse(saved);
          if (t) config.headers.Authorization = `Bearer ${t}`;
        } catch { /* ignore */ }
      }
      return config;
    });

    instance.interceptors.response.use(
      (res) => res,
      (err) => {
        if (err.response && err.response.status === 401) {
          sessionStorage.removeItem("auth");
          setUser(null);
          setRole(null);
          setToken(null);
        }
        return Promise.reject(err);
      }
    );

    return instance;
  }, []);

  async function login(usuario, contrasena) {
    const res = await api.post("/api/login", { usuario, contrasena });
    const { access_token, usuario: u, role: r } = res.data;
    sessionStorage.setItem("auth", JSON.stringify({ token: access_token, user: u, role: r }));
    setToken(access_token);
    setUser(u);
    setRole(r);
  }

  function logout() {
    sessionStorage.removeItem("auth");
    setToken(null);
    setUser(null);
    setRole(null);
  }

  return (
    <AuthContext.Provider value={{ user, role, token, login, logout, api }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

export { AuthContext };
