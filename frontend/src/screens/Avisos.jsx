import { useState, useEffect, useCallback } from "react";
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

export default function Avisos() {
  const { user, api } = useAuth();
  const navigate = useNavigate();

  const [ahora,   setAhora]   = useState(new Date());
  const [avisos,  setAvisos]  = useState([]);
  const [sending, setSending] = useState(null);

  // Clock
  useEffect(() => {
    const t = setInterval(() => setAhora(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const fecha = ahora.toLocaleDateString("es-PE", { day: "numeric", month: "long", year: "numeric" }).toUpperCase();
  const hora  = ahora.toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" });

  // Fetch alerts and poll every 10s
  const fetchAvisos = useCallback(() => {
    api.get("/api/avisos")
      .then(res => setAvisos(res.data))
      .catch(() => {});
  }, [api]);

  useEffect(() => {
    fetchAvisos();
    const interval = setInterval(fetchAvisos, 10000);
    return () => clearInterval(interval);
  }, [fetchAvisos]);

  async function reenviar(id) {
    setSending(id);
    try {
      await api.post("/api/avisos/enviar", { id });
      fetchAvisos();
    } catch {}
    finally { setSending(null); }
  }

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
      <div style={{ flex: 1, padding: "20px", display: "flex", flexDirection: "column", gap: 16 }}>
        <h2 style={{ margin: 0, color: C.cyan, fontSize: 16, fontWeight: 700, letterSpacing: 1, textAlign: "center" }}>
          HISTORIAL DE AVISOS
        </h2>

        <div style={{
          background: C.card, borderRadius: 10,
          border: `1px solid ${C.border}`,
          overflow: "hidden",
        }}>
          {/* Table header */}
          <div style={{
            display: "grid",
            gridTemplateColumns: "1.2fr 0.8fr 2fr 1fr 0.8fr",
            background: C.panel,
            borderBottom: `1px solid ${C.border}`,
            padding: "10px 16px",
          }}>
            {["FECHA", "TIPO", "MENSAJE", "ESTADO", "ACCIÓN"].map(h => (
              <span key={h} style={{ fontSize: 11, color: C.cyan, fontWeight: 700, letterSpacing: 0.5 }}>
                {h}
              </span>
            ))}
          </div>

          {/* Table rows */}
          {avisos.length === 0 ? (
            <div style={{ padding: "30px 16px", textAlign: "center", color: C.cyan, opacity: 0.5, fontSize: 13 }}>
              No hay avisos registrados
            </div>
          ) : (
            avisos.map((a, i) => (
              <div key={a.id ?? i} style={{
                display: "grid",
                gridTemplateColumns: "1.2fr 0.8fr 2fr 1fr 0.8fr",
                padding: "10px 16px",
                borderBottom: `1px solid ${C.border}33`,
                alignItems: "center",
              }}>
                <span style={{ fontSize: 12, color: C.white }}>
                  {a.fecha || "—"}
                </span>
                <span style={{
                  fontSize: 11, fontWeight: 700,
                  color: a.tipo === "alerta" ? C.red : C.cyan,
                  textTransform: "uppercase",
                }}>
                  {a.tipo || "—"}
                </span>
                <span style={{ fontSize: 12, color: C.white }}>
                  {a.mensaje || "—"}
                </span>
                <span style={{
                  fontSize: 12, fontWeight: 700,
                  color: a.enviado ? C.green : C.red,
                }}>
                  {a.enviado ? "✓ Enviado" : "✗ No enviado"}
                </span>
                <button
                  onClick={() => reenviar(a.id)}
                  disabled={sending === a.id}
                  style={{
                    background: C.navBtn, color: C.white, border: "none",
                    borderRadius: 4, padding: "6px 10px",
                    fontSize: 11, fontWeight: 700, cursor: "pointer", letterSpacing: 0.3,
                    opacity: sending === a.id ? 0.5 : 1,
                  }}
                >
                  {sending === a.id ? "..." : "REENVIAR"}
                </button>
              </div>
            ))
          )}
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
        <button onClick={() => navigate("/configuracion")} style={{
          flex: 1, padding: "10px 6px",
          background: C.navBtn, color: C.white,
          border: "none", borderRadius: 6,
          fontSize: 12, fontWeight: 700, cursor: "pointer", letterSpacing: 0.5,
          display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
        }}>
          <span style={{ fontSize: 7 }}>●</span>CONFIGURACIÓN
        </button>
      </div>
    </div>
  );
}
