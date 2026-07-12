import { useState } from "react";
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

export default function LoginScreen() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [showForm,   setShowForm]   = useState(false);
  const [usuario,    setUsuario]    = useState("");
  const [contrasena, setContrasena] = useState("");
  const [error,      setError]      = useState("");
  const [cargando,   setCargando]   = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setCargando(true);
    try {
      await login(usuario, contrasena);
      navigate("/dashboard");
    } catch (err) {
      const msg = err.response?.data?.detail || err.response?.data?.message || "Error de autenticación";
      setError(msg);
    } finally {
      setCargando(false);
    }
  }

  return (
    <div style={{
      background: C.bg, minHeight: "100vh",
      display: "flex", alignItems: "center", justifyContent: "space-around",
      padding: "60px 80px", fontFamily: "'Segoe UI', system-ui, sans-serif",
      position: "relative",
    }}>
      {/* Left side — branding */}
      <div>
        <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 36 }}>
          <Img src="/imagenes/logo.png" alt="logo.png" width={48} height={48} />
          <div style={{ fontSize: 13, color: C.white, lineHeight: 1.4, fontWeight: 600 }}>
            INGENIERÍA<br />MECATRÓNICA UNT
          </div>
        </div>
        <h1 style={{
          fontSize: 52, fontWeight: 900, color: C.white,
          margin: "0 0 40px 0", lineHeight: 1.05, letterSpacing: -1,
        }}>
          DESHIDRATADOR<br />DE FRUTAS
        </h1>

        {!showForm && (
          <button
            onClick={() => setShowForm(true)}
            style={{
              background: C.green, color: C.white, border: "none",
              borderRadius: 8, padding: "16px 70px",
              fontSize: 20, fontWeight: 900, cursor: "pointer", letterSpacing: 1,
            }}
          >
            INICIAR
          </button>
        )}

        {/* Login form with smooth transition */}
        <div style={{
          opacity: showForm ? 1 : 0,
          transform: showForm ? "translateY(0)" : "translateY(20px)",
          transition: "opacity 0.5s ease, transform 0.5s ease",
          pointerEvents: showForm ? "auto" : "none",
          marginTop: showForm ? 0 : -20,
        }}>
          {showForm && (
            <form onSubmit={handleSubmit} style={{
              background: C.card,
              border: `1px solid ${C.border}`,
              borderRadius: 10,
              padding: "28px 32px",
              display: "flex", flexDirection: "column", gap: 16,
              width: 340,
            }}>
              <div>
                <label style={{ fontSize: 11, color: C.cyan, fontWeight: 700, letterSpacing: 0.5 }}>
                  USUARIO
                </label>
                <input
                  type="text"
                  value={usuario}
                  onChange={e => setUsuario(e.target.value)}
                  autoFocus
                  style={{
                    display: "block", width: "100%",
                    background: C.input, border: `1px solid ${C.border}`,
                    borderRadius: 4, color: C.white,
                    padding: "10px 12px", marginTop: 5,
                    fontSize: 14, boxSizing: "border-box", outline: "none",
                  }}
                />
              </div>

              <div>
                <label style={{ fontSize: 11, color: C.cyan, fontWeight: 700, letterSpacing: 0.5 }}>
                  CONTRASEÑA
                </label>
                <input
                  type="password"
                  value={contrasena}
                  onChange={e => setContrasena(e.target.value)}
                  style={{
                    display: "block", width: "100%",
                    background: C.input, border: `1px solid ${C.border}`,
                    borderRadius: 4, color: C.white,
                    padding: "10px 12px", marginTop: 5,
                    fontSize: 14, boxSizing: "border-box", outline: "none",
                  }}
                />
              </div>

              {error && (
                <div style={{
                  background: `${C.red}22`,
                  border: `1px solid ${C.red}`,
                  borderRadius: 4, padding: "8px 12px",
                  color: C.red, fontSize: 12, fontWeight: 600,
                }}>
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={cargando}
                style={{
                  background: C.green, color: C.white, border: "none",
                  borderRadius: 6, padding: "12px",
                  fontSize: 16, fontWeight: 900, cursor: "pointer", letterSpacing: 1,
                  opacity: cargando ? 0.6 : 1,
                }}
              >
                {cargando ? "INGRESANDO..." : "INGRESAR"}
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Right side — dehydrator image */}
      <Img src="/imagenes/deshidratador.png" alt="deshidratador.png" width={300} height={300} />
    </div>
  );
}
