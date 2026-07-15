import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer,
} from "recharts";

const C = {
  bg:     "#050c2e",
  panel:  "#0b1640",
  card:   "#0d1b4b",
  navBtn: "#1a3fa3",
  green:  "#00c853",
  red:    "#cc2222",
  white:  "#ffffff",
  cyan:   "#4fc3f7",
  input:  "#071030",
  border: "#1a3060",
};

const TEMP_MIN = 0;
const TEMP_MAX = 100;

function Termometro({ temperatura }) {
  const valor = temperatura ?? 0;
  const pct   = Math.min(100, Math.max(0, ((valor - TEMP_MIN) / (TEMP_MAX - TEMP_MIN)) * 100));
  const color = pct < 25 ? "#4fc3f7"
              : pct < 50 ? "#00c853"
              : pct < 75 ? "#f9a825"
              :             "#cc2222";

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, userSelect: "none" }}>
      <span style={{ fontSize: 10, color: C.cyan, fontWeight: 700 }}>{TEMP_MAX}°</span>

      {/* Tubo del termómetro */}
      <div style={{
        width: 22, height: 110,
        background: C.input, borderRadius: 11,
        border: `1px solid ${C.border}`,
        position: "relative", overflow: "hidden",
        display: "flex", alignItems: "flex-end",
      }}>
        <div style={{
          width: "100%",
          height: `${pct}%`,
          background: `linear-gradient(to top, ${color}, ${color}aa)`,
          borderRadius: 11,
          transition: "height 0.6s ease, background 0.6s ease",
          boxShadow: `0 0 10px ${color}66`,
        }} />
        {/* Marcas de escala */}
        {[25, 50, 75].map(mark => (
          <div key={mark} style={{
            position: "absolute",
            bottom: `${mark}%`,
            left: 0, right: 0,
            height: 1,
            background: `${C.border}99`,
          }} />
        ))}
      </div>

      {/* Bulbo inferior */}
      <div style={{
        width: 22, height: 22, borderRadius: "50%",
        background: color,
        border: `2px solid ${C.border}`,
        boxShadow: `0 0 10px ${color}88`,
        transition: "background 0.6s ease, box-shadow 0.6s ease",
      }} />

      <span style={{ fontSize: 10, color: C.cyan, fontWeight: 700 }}>{TEMP_MIN}°</span>
    </div>
  );
}

function Img({ src, alt, width, height, style = {} }) {
  const [err, setErr] = useState(false);
  if (err) {
    return (
      <div style={{
        width, height, background: C.panel,
        border: `2px dashed ${C.border}`, borderRadius: 8,
        display: "flex", flexDirection: "column",
        alignItems: "center", justifyContent: "center",
        gap: 4, ...style,
      }}>
        <span style={{ fontSize: 18, opacity: 0.4 }}>🖼</span>
        <span style={{ fontSize: 10, color: C.cyan, opacity: 0.7, textAlign: "center", padding: "0 6px" }}>{alt}</span>
      </div>
    );
  }
  return (
    <img
      src={src} alt={alt}
      width={width} height={height}
      onError={() => setErr(true)}
      style={{ objectFit: "contain", borderRadius: 8, ...style }}
    />
  );
}

export default function Dashboard() {
  const { user, role, logout, api } = useAuth();
  const navigate = useNavigate();

  const [subScreen,    setSubScreen]    = useState("control");
  const [datos,        setDatos]        = useState([]);
  const [conectado,    setConectado]    = useState(false);
  const [sistemaActivo, setSistemaActivo] = useState(false);
  const [setPoint,     setSetPoint]     = useState("");
  const [cargando,     setCargando]     = useState(false);
  const [ahora,        setAhora]        = useState(new Date());
  const [recetasData,  setRecetasData]  = useState({ recetas: { naranja: 60, arandanos: 55 }, receta_activa: "naranja" });
  const wsRef = useRef(null);

  // Cargar recetas
  useEffect(() => {
    async function loadRecetas() {
      try {
        const { data } = await api.get("/api/recetas");
        setRecetasData(data);
        if (data.receta_activa && data.recetas[data.receta_activa]) {
          setSetPoint(data.recetas[data.receta_activa]);
        }
      } catch (err) {
        console.error("Error al cargar recetas", err);
      }
    }
    loadRecetas();
  }, [api]);

  async function seleccionarReceta(nombre) {
    if (role === "visitante") return;
    try {
      const res = await api.put("/api/recetas/seleccionar", { nombre });
      if (res.data.status === "success") {
        setRecetasData(prev => ({ ...prev, receta_activa: nombre }));
        setSetPoint(recetasData.recetas[nombre]);
      }
    } catch (err) {
      console.error(err);
      alert("Error al seleccionar receta");
    }
  }

  async function guardarReceta(nombre, tempStr) {
    if (role !== "admin") return;
    const temp = parseFloat(tempStr);
    if (isNaN(temp)) return;
    try {
      const res = await api.put("/api/recetas/modificar", { nombre, setpoint: temp });
      if (res.data.status === "success") {
        setRecetasData(prev => ({ ...prev, recetas: res.data.recetas }));
        if (recetasData.receta_activa === nombre) {
          setSetPoint(temp);
        }
        alert("Receta guardada exitosamente");
      }
    } catch (err) {
      console.error(err);
      alert("Error al guardar receta");
    }
  }

  // Clock
  useEffect(() => {
    const t = setInterval(() => setAhora(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  // WebSocket
  useEffect(() => {
    function conectar() {
      const ws = new WebSocket("ws://localhost:8000/ws/sensores");
      wsRef.current = ws;
      ws.onopen    = () => setConectado(true);
      ws.onmessage = ({ data }) => {
        try {
          const p = JSON.parse(data);
          if (p.estado) return;
          setDatos(prev => [...prev.slice(-49), { ...p, time: new Date().toLocaleTimeString() }]);
        } catch {}
      };
      ws.onclose = () => { setConectado(false); setTimeout(conectar, 3000); };
      ws.onerror  = () => ws.close();
    }
    conectar();
    return () => {
      if (wsRef.current) { wsRef.current.onclose = null; wsRef.current.close(); }
    };
  }, []);

  async function enviarComando(encendido) {
    setCargando(true);
    try {
      const payload = { encendido };
      if (encendido) {
        payload.setpoint = parseFloat(setPoint) || 0;
      }
      const res = await fetch("http://localhost:8000/api/led", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) setSistemaActivo(encendido);
    } catch {}
    finally { setCargando(false); }
  }

  const ultimo = datos[datos.length - 1];
  const fecha  = ahora.toLocaleDateString("es-PE", { day: "numeric", month: "long", year: "numeric" }).toUpperCase();
  const hora   = ahora.toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" });

  // Navigation items
  const baseNav = [
    { id: "control",      label: "CONTROL" },
    { id: "trazabilidad", label: "TRAZABILIDAD" },
    { id: "recetas",      label: "RECETAS" },
  ];
  const adminNav = [
    { id: "configuracion", label: "CONFIGURACIÓN", route: "/configuracion" },
    { id: "avisos",        label: "AVISOS",         route: "/avisos" },
  ];

  function Header() {
    return (
      <div style={{
        display: "flex", alignItems: "center", justifyContent: "space-between",
        padding: "10px 20px", background: C.panel, borderBottom: `1px solid ${C.border}`,
        flexShrink: 0,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <Img src="/imagenes/logo.png" alt="logo.png" width={36} height={36} />
          <div style={{ fontSize: 11, color: C.white, lineHeight: 1.4, fontWeight: 600 }}>
            INGENIERÍA<br />MECATRÓNICA UNT
          </div>
        </div>
        <div style={{ display: "flex", gap: 28, alignItems: "center" }}>
          <div style={{ fontSize: 12 }}>
            <span style={{ color: C.cyan, fontWeight: 700 }}>OPERARIO: </span>
            <span style={{ color: C.white }}>{user || "---"}</span>
          </div>
          <div style={{ fontSize: 12 }}>
            <span style={{ color: C.cyan, fontWeight: 700 }}>FECHA Y{" "}HORA{"  "}</span>
            <span style={{ color: C.white }}>{fecha}{"  "}{hora}</span>
          </div>
          <button
            onClick={() => { logout(); navigate("/login"); }}
            style={{
              background: C.red, color: C.white, border: "none",
              borderRadius: 4, padding: "6px 14px",
              fontSize: 11, fontWeight: 700, cursor: "pointer", letterSpacing: 0.5,
            }}
          >
            CERRAR SESIÓN
          </button>
        </div>
      </div>
    );
  }

  function NavBar() {
    const items = baseNav.filter(i => i.id !== subScreen);
    const extras = role === "admin" ? adminNav : [];

    return (
      <div style={{
        display: "flex", gap: 10, padding: "12px 20px",
        background: C.panel, borderTop: `1px solid ${C.border}`, flexShrink: 0,
      }}>
        {items.map(({ id, label }) => (
          <button key={id} onClick={() => setSubScreen(id)} style={{
            flex: 1, padding: "10px 6px",
            background: C.navBtn, color: C.white,
            border: "none", borderRadius: 6,
            fontSize: 12, fontWeight: 700, cursor: "pointer", letterSpacing: 0.5,
            display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
          }}>
            <span style={{ fontSize: 7 }}>●</span>{label}
          </button>
        ))}
        {extras.map(({ id, label, route }) => (
          <button key={id} onClick={() => navigate(route)} style={{
            flex: 1, padding: "10px 6px",
            background: C.navBtn, color: C.white,
            border: "none", borderRadius: 6,
            fontSize: 12, fontWeight: 700, cursor: "pointer", letterSpacing: 0.5,
            display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
          }}>
            <span style={{ fontSize: 7 }}>●</span>{label}
          </button>
        ))}
      </div>
    );
  }

  return (
    <div style={{
      background: C.bg, minHeight: "100vh",
      display: "flex", flexDirection: "column",
      fontFamily: "'Segoe UI', system-ui, sans-serif",
    }}>
      <Header />

      <div style={{ flex: 1, padding: "16px 20px", display: "flex", flexDirection: "column", gap: 16, minHeight: 0 }}>

        {/* ── CONTROL ────────────────────────────────────────────────────── */}
        {subScreen === "control" && (
          <div style={{ display: "flex", gap: 16, flex: 1 }}>

            {/* Panel izquierdo: botones */}
            <div style={{ background: C.card, borderRadius: 10, padding: 20, flex: 1, display: "flex", flexDirection: "column", gap: 14 }}>
              <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                <button
                  onClick={() => enviarComando(true)}
                  disabled={cargando || role === "visitante"}
                  style={{
                    background: C.green, color: C.white, border: "none",
                    borderRadius: 6, padding: "14px 30px",
                    fontSize: 16, fontWeight: 900, cursor: role === "visitante" ? "not-allowed" : "pointer", letterSpacing: 1,
                    opacity: role === "visitante" ? 0.5 : 1,
                  }}
                >
                  INICIO
                </button>
                <button
                  onClick={() => enviarComando(false)}
                  disabled={cargando || role === "visitante"}
                  style={{
                    background: C.red, color: C.white, border: "none",
                    borderRadius: 6, padding: "14px 30px",
                    fontSize: 16, fontWeight: 900, cursor: role === "visitante" ? "not-allowed" : "pointer", letterSpacing: 1,
                    opacity: role === "visitante" ? 0.5 : 1,
                  }}
                >
                  STOP
                </button>
                <div style={{
                  marginLeft: "auto", width: 52, height: 52, borderRadius: "50%",
                  background: sistemaActivo ? C.green : "#1a2555",
                  border: `3px solid ${sistemaActivo ? "#00ff88" : "#2a3570"}`,
                  boxShadow: sistemaActivo ? "0 0 14px #00c85366" : "none",
                  transition: "all 0.3s",
                }} />
              </div>

              <button
                onClick={() => enviarComando(false)}
                style={{
                  width: "100%", padding: "12px",
                  background: "repeating-linear-gradient(45deg, #f9a825 0, #f9a825 12px, #111 12px, #111 24px)",
                  color: C.white, border: "3px solid #f9a825", borderRadius: 6,
                  fontSize: 14, fontWeight: 900, cursor: "pointer", letterSpacing: 2,
                  textShadow: "1px 1px 3px #000",
                }}
              >
                PARADA EMERGENCIA
              </button>
            </div>

            {/* Panel derecho: sensores */}
            <div style={{ background: C.card, borderRadius: 10, padding: 20, flex: 1, display: "flex", flexDirection: "column", gap: 16 }}>
              <div>
                <label style={{ fontSize: 11, color: C.cyan, fontWeight: 700, letterSpacing: 0.5 }}>
                  SET POINT TEMPERATURA:
                </label>
                <input
                  type="number"
                  value={setPoint}
                  onChange={e => setSetPoint(e.target.value)}
                  disabled={role === "visitante"}
                  placeholder="°C"
                  style={{
                    display: "block", width: "100%",
                    background: C.input, border: `1px solid ${C.border}`,
                    borderRadius: 4, color: C.white,
                    padding: "7px 10px", marginTop: 5,
                    fontSize: 14, boxSizing: "border-box", outline: "none",
                    opacity: role === "visitante" ? 0.6 : 1,
                    cursor: role === "visitante" ? "not-allowed" : "text",
                  }}
                />
              </div>
              <div>
                <label style={{ fontSize: 11, color: C.cyan, fontWeight: 700, letterSpacing: 0.5 }}>
                  TEMPERATURA:
                </label>
                <div style={{ background: C.input, border: `1px solid ${C.border}`, borderRadius: 4, padding: "7px 10px", marginTop: 5, fontSize: 14, color: C.white }}>
                  {ultimo?.temperatura !== undefined ? `${ultimo.temperatura.toFixed(1)} °C` : "--"}
                </div>
              </div>
              <div>
                <label style={{ fontSize: 11, color: C.cyan, fontWeight: 700, letterSpacing: 0.5 }}>
                  HUMEDAD:
                </label>
                <div style={{ background: C.input, border: `1px solid ${C.border}`, borderRadius: 4, padding: "7px 10px", marginTop: 5, fontSize: 14, color: C.white }}>
                  {ultimo?.humedad !== undefined ? `${ultimo.humedad.toFixed(1)} %` : "--"}
                </div>
              </div>

              <div style={{ display: "flex", gap: 12, marginTop: "auto", alignItems: "flex-end" }}>
                <Img src="/imagenes/elemento_calefactor.png" alt="elemento_calefactor.png" width={90} height={80} />
                <Termometro temperatura={ultimo?.temperatura} />
              </div>
            </div>
          </div>
        )}

        {/* ── TRAZABILIDAD ─────────────────────────────────────────────── */}
        {subScreen === "trazabilidad" && (
          <div style={{ display: "flex", gap: 16, flex: 1 }}>
            <div style={{ background: C.card, borderRadius: 10, padding: 20, flex: 1 }}>
              <h3 style={{ margin: "0 0 12px", color: C.cyan, fontSize: 13, fontWeight: 700, letterSpacing: 1 }}>
                TEMPERATURA
              </h3>
              <ResponsiveContainer width="100%" height={220}>
                <LineChart data={datos}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1a2a6c" />
                  <XAxis dataKey="time" stroke={C.cyan} tick={{ fontSize: 10, fill: C.cyan }} />
                  <YAxis stroke={C.cyan} tick={{ fontSize: 10, fill: C.cyan }} />
                  <Tooltip contentStyle={{ background: C.card, border: `1px solid ${C.border}`, color: C.white }} />
                  <Legend wrapperStyle={{ color: C.white }} />
                  <Line type="monotone" dataKey="temperatura" stroke={C.cyan} dot={false} name="°C" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div style={{ background: C.card, borderRadius: 10, padding: 20, flex: 1 }}>
              <h3 style={{ margin: "0 0 12px", color: C.cyan, fontSize: 13, fontWeight: 700, letterSpacing: 1 }}>
                HUMEDAD
              </h3>
              <ResponsiveContainer width="100%" height={220}>
                <LineChart data={datos}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1a2a6c" />
                  <XAxis dataKey="time" stroke={C.cyan} tick={{ fontSize: 10, fill: C.cyan }} />
                  <YAxis stroke={C.cyan} tick={{ fontSize: 10, fill: C.cyan }} />
                  <Tooltip contentStyle={{ background: C.card, border: `1px solid ${C.border}`, color: C.white }} />
                  <Legend wrapperStyle={{ color: C.white }} />
                  <Line type="monotone" dataKey="humedad" stroke="#06b6d4" dot={false} name="%" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* ── RECETAS ──────────────────────────────────────────────────── */}
        {subScreen === "recetas" && (
          <div style={{ display: "flex", gap: 16, flex: 1, minHeight: 300 }}>
            {["naranja", "arandanos"].map(fruta => {
              const label = fruta.toUpperCase();
              const activa = recetasData.receta_activa === fruta;
              const tempActual = recetasData.recetas[fruta];

              return (
                <div key={fruta} style={{
                  background: C.card, borderRadius: 10, padding: 20, flex: 1,
                  display: "flex", flexDirection: "column", gap: 16,
                  border: activa ? `2px solid ${C.green}` : `1px solid ${C.border}`,
                  boxShadow: activa ? `0 0 15px ${C.green}44` : "none"
                }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <h3 style={{ margin: 0, color: C.cyan, fontSize: 18, fontWeight: 800 }}>
                      {label}
                    </h3>
                    {activa && (
                      <span style={{
                        background: C.green, color: C.white, padding: "4px 8px",
                        borderRadius: 4, fontSize: 10, fontWeight: 700
                      }}>
                        ACTIVA
                      </span>
                    )}
                  </div>
                  
                  <div style={{ flex: 1 }}>
                    <label style={{ fontSize: 11, color: C.cyan, fontWeight: 700, letterSpacing: 0.5 }}>
                      SET POINT DE TEMPERATURA (°C):
                    </label>
                    {role === "admin" ? (
                      <div style={{ display: "flex", gap: 10, marginTop: 5 }}>
                        <input 
                          type="number"
                          defaultValue={tempActual}
                          id={`input-temp-${fruta}`}
                          style={{
                            flex: 1, background: C.input, border: `1px solid ${C.border}`,
                            borderRadius: 4, color: C.white, padding: "7px 10px",
                            fontSize: 14, outline: "none"
                          }}
                        />
                        <button
                          onClick={() => {
                            const val = document.getElementById(`input-temp-${fruta}`).value;
                            guardarReceta(fruta, val);
                          }}
                          style={{
                            background: C.navBtn, color: C.white, border: "none", borderRadius: 4,
                            padding: "0 15px", fontSize: 12, fontWeight: 700, cursor: "pointer"
                          }}
                        >
                          GUARDAR
                        </button>
                      </div>
                    ) : (
                      <div style={{
                        background: C.input, border: `1px solid ${C.border}`,
                        borderRadius: 4, color: C.white, padding: "7px 10px",
                        fontSize: 14, marginTop: 5
                      }}>
                        {tempActual} °C
                      </div>
                    )}
                  </div>

                  {role !== "visitante" && (
                    <button
                      onClick={() => seleccionarReceta(fruta)}
                      disabled={activa}
                      style={{
                        background: activa ? C.border : C.green,
                        color: activa ? C.cyan : C.white,
                        border: "none", borderRadius: 6, padding: "12px",
                        fontSize: 14, fontWeight: 800,
                        cursor: activa ? "default" : "pointer",
                        opacity: activa ? 0.6 : 1
                      }}
                    >
                      {activa ? "SELECCIONADA" : "SELECCIONAR RECETA"}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

      </div>

      <NavBar />
    </div>
  );
}
