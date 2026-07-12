import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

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

export default function Configuracion() {
  const { user, api } = useAuth();
  const navigate = useNavigate();

  const [ahora, setAhora] = useState(new Date());
  const [msg,   setMsg]   = useState({ text: "", ok: false });

  const [tempMin,    setTempMin]    = useState("");
  const [tempMax,    setTempMax]    = useState("");
  const [humMin,     setHumMin]     = useState("");
  const [humMax,     setHumMax]     = useState("");
  const [metaPeso,   setMetaPeso]   = useState("");
  const [metaTiempo, setMetaTiempo] = useState("");
  const [correo,     setCorreo]     = useState("");
  const [autoNotif,  setAutoNotif]  = useState(false);
  const [guardando,  setGuardando]  = useState(false);

  // Clock
  useEffect(() => {
    const t = setInterval(() => setAhora(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const fecha = ahora.toLocaleDateString("es-PE", { day: "numeric", month: "long", year: "numeric" }).toUpperCase();
  const hora  = ahora.toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" });

  // Fetch thresholds on mount
  useEffect(() => {
    api.get("/api/umbrales").then(res => {
      const d = res.data;
      if (d.temp_min  !== undefined) setTempMin(d.temp_min);
      if (d.temp_max  !== undefined) setTempMax(d.temp_max);
      if (d.hum_min   !== undefined) setHumMin(d.hum_min);
      if (d.hum_max   !== undefined) setHumMax(d.hum_max);
      if (d.meta_peso !== undefined) setMetaPeso(d.meta_peso);
      if (d.meta_tiempo !== undefined) setMetaTiempo(d.meta_tiempo);
      if (d.correo    !== undefined) setCorreo(d.correo);
      if (d.auto_notif !== undefined) setAutoNotif(d.auto_notif);
    }).catch(() => {});
  }, [api]);

  async function handleSave() {
    setGuardando(true);
    setMsg({ text: "", ok: false });
    try {
      await api.put("/api/umbrales", {
        temp_min:    Number(tempMin),
        temp_max:    Number(tempMax),
        hum_min:     Number(humMin),
        hum_max:     Number(humMax),
        meta_peso:   Number(metaPeso),
        meta_tiempo: Number(metaTiempo),
        correo,
        auto_notif:  autoNotif,
      });
      setMsg({ text: "✓ Configuración guardada correctamente", ok: true });
    } catch (err) {
      const detail = err.response?.data?.detail || "Error al guardar configuración";
      setMsg({ text: `✗ ${detail}`, ok: false });
    } finally {
      setGuardando(false);
      setTimeout(() => setMsg({ text: "", ok: false }), 4000);
    }
  }

  const inputStyle = {
    display: "block", width: "100%",
    background: C.input, border: `1px solid ${C.border}`,
    borderRadius: 4, color: C.white,
    padding: "10px 12px", marginTop: 5,
    fontSize: 14, boxSizing: "border-box", outline: "none",
  };

  const labelStyle = {
    fontSize: 11, color: C.cyan, fontWeight: 700, letterSpacing: 0.5,
  };

  return (
    <div style={{
      background: C.bg, minHeight: "100vh",
      display: "flex", flexDirection: "column",
      fontFamily: "'Segoe UI', system-ui, sans-serif",
    }}>
      {/* Header */}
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
            <span style={{ color: C.cyan, fontWeight: 700 }}>FECHA Y HORA{"  "}</span>
            <span style={{ color: C.white }}>{fecha}{"  "}{hora}</span>
          </div>
        </div>
      </div>

      {/* Content */}
      <div style={{ flex: 1, padding: "20px", display: "flex", justifyContent: "center" }}>
        <div style={{
          background: C.card, borderRadius: 10,
          border: `1px solid ${C.border}`,
          padding: "28px 36px", width: "100%", maxWidth: 560,
          display: "flex", flexDirection: "column", gap: 16,
        }}>
          <h2 style={{ margin: 0, color: C.cyan, fontSize: 16, fontWeight: 700, letterSpacing: 1, textAlign: "center" }}>
            CONFIGURACIÓN DE UMBRALES
          </h2>

          <div style={{ display: "flex", gap: 16 }}>
            <div style={{ flex: 1 }}>
              <label style={labelStyle}>TEMPERATURA MÍNIMA (°C)</label>
              <input type="number" value={tempMin} onChange={e => setTempMin(e.target.value)} style={inputStyle} />
            </div>
            <div style={{ flex: 1 }}>
              <label style={labelStyle}>TEMPERATURA MÁXIMA (°C)</label>
              <input type="number" value={tempMax} onChange={e => setTempMax(e.target.value)} style={inputStyle} />
            </div>
          </div>

          <div style={{ display: "flex", gap: 16 }}>
            <div style={{ flex: 1 }}>
              <label style={labelStyle}>HUMEDAD MÍNIMA (%)</label>
              <input type="number" value={humMin} onChange={e => setHumMin(e.target.value)} style={inputStyle} />
            </div>
            <div style={{ flex: 1 }}>
              <label style={labelStyle}>HUMEDAD MÁXIMA (%)</label>
              <input type="number" value={humMax} onChange={e => setHumMax(e.target.value)} style={inputStyle} />
            </div>
          </div>

          <div style={{ display: "flex", gap: 16 }}>
            <div style={{ flex: 1 }}>
              <label style={labelStyle}>META DE PESO (g)</label>
              <input type="number" value={metaPeso} onChange={e => setMetaPeso(e.target.value)} style={inputStyle} />
            </div>
            <div style={{ flex: 1 }}>
              <label style={labelStyle}>META DE TIEMPO (min)</label>
              <input type="number" value={metaTiempo} onChange={e => setMetaTiempo(e.target.value)} style={inputStyle} />
            </div>
          </div>

          <div>
            <label style={labelStyle}>CORREO DE NOTIFICACIÓN</label>
            <input type="email" value={correo} onChange={e => setCorreo(e.target.value)} placeholder="correo@ejemplo.com" style={inputStyle} />
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 4 }}>
            <label style={labelStyle}>AUTO-NOTIFICACIÓN</label>
            <div
              onClick={() => setAutoNotif(!autoNotif)}
              style={{
                width: 44, height: 24, borderRadius: 12, cursor: "pointer",
                background: autoNotif ? C.green : C.input,
                border: `1px solid ${autoNotif ? C.green : C.border}`,
                position: "relative", transition: "background 0.3s",
              }}
            >
              <div style={{
                width: 18, height: 18, borderRadius: "50%",
                background: C.white,
                position: "absolute", top: 2,
                left: autoNotif ? 22 : 4,
                transition: "left 0.3s",
                boxShadow: "0 1px 4px #0004",
              }} />
            </div>
          </div>

          {msg.text && (
            <div style={{
              background: msg.ok ? `${C.green}22` : `${C.red}22`,
              border: `1px solid ${msg.ok ? C.green : C.red}`,
              borderRadius: 4, padding: "8px 12px",
              color: msg.ok ? C.green : C.red,
              fontSize: 12, fontWeight: 600,
              transition: "opacity 0.3s",
            }}>
              {msg.text}
            </div>
          )}

          <button
            onClick={handleSave}
            disabled={guardando}
            style={{
              background: C.green, color: C.white, border: "none",
              borderRadius: 6, padding: "12px",
              fontSize: 15, fontWeight: 900, cursor: "pointer", letterSpacing: 1,
              opacity: guardando ? 0.6 : 1, marginTop: 4,
            }}
          >
            {guardando ? "GUARDANDO..." : "GUARDAR CONFIGURACIÓN"}
          </button>
        </div>
      </div>

      {/* NavBar */}
      <div style={{
        display: "flex", gap: 10, padding: "12px 20px",
        background: C.panel, borderTop: `1px solid ${C.border}`, flexShrink: 0,
      }}>
        <button onClick={() => navigate("/dashboard")} style={{
          flex: 1, padding: "10px 6px",
          background: C.navBtn, color: C.white,
          border: "none", borderRadius: 6,
          fontSize: 12, fontWeight: 700, cursor: "pointer", letterSpacing: 0.5,
          display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
        }}>
          <span style={{ fontSize: 7 }}>●</span>INICIO
        </button>
        <button onClick={() => navigate("/avisos")} style={{
          flex: 1, padding: "10px 6px",
          background: C.navBtn, color: C.white,
          border: "none", borderRadius: 6,
          fontSize: 12, fontWeight: 700, cursor: "pointer", letterSpacing: 0.5,
          display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
        }}>
          <span style={{ fontSize: 7 }}>●</span>AVISOS
        </button>
      </div>
    </div>
  );
}
