import { useState, useEffect, useRef } from "react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer,
} from "recharts";

function App() {
  const [datos, setDatos] = useState([]);
  const [ledEncendido, setLedEncendido] = useState(false);
  const [conectado, setConectado] = useState(false);
  const [cargando, setCargando] = useState(false);
  const wsRef = useRef(null);

  // WebSocket para datos en tiempo real
  useEffect(() => {
    function conectarWebSocket() {
      const ws = new WebSocket("ws://localhost:8000/ws/sensores");
      wsRef.current = ws;

      ws.onopen = () => {
        setConectado(true);
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.estado) return;
          
          const nuevo = {
            ...data,
            time: new Date().toLocaleTimeString(),
          };
          
          setDatos((prev) => [...prev.slice(-49), nuevo]);
        } catch (e) {
          console.error("Error:", e);
        }
      };

      ws.onclose = () => {
        setConectado(false);
        setTimeout(conectarWebSocket, 3000);
      };

      ws.onerror = (error) => {
        console.error("Error:", error);
        ws.close();
      };
    }

    conectarWebSocket();

    return () => {
      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.close();
      }
    };
  }, []);

  // Controlar LED
  async function enviarComando(estado) {
    setCargando(true);

    try {
      const respuesta = await fetch("http://localhost:8000/api/led", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ encendido: estado }),
      });

      if (respuesta.ok) {
        setLedEncendido(estado);
      }
    } catch (error) {
      console.error("Error:", error);
    } finally {
      setCargando(false);
    }
  }

  const ultimo = datos[datos.length - 1];

  return (
    <div style={{ 
      background: "#f0f9ff", 
      minHeight: "100vh", 
      padding: "20px",
      fontFamily: "system-ui"
    }}>
      
      {/* Header */}
      <div style={{
        background: "#0ea5e9",
        color: "white",
        padding: "20px",
        borderRadius: "8px",
        marginBottom: "30px",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center"
      }}>
        <h1 style={{ margin: 0 }}>HMI Deshidratador</h1>
        <div style={{
          background: conectado ? "#10b981" : "#ef4444",
          padding: "8px 16px",
          borderRadius: "20px",
          fontSize: "14px",
          fontWeight: "bold"
        }}>
          {conectado ? "● En línea" : "● Sin conexión"}
        </div>
      </div>

      {/* Control del LED */}
      <div style={{
        background: "white",
        padding: "20px",
        borderRadius: "8px",
        marginBottom: "30px",
        border: "2px solid #06b6d4"
      }}>
        <h2 style={{ margin: "0 0 15px 0", color: "#0369a1" }}>LED</h2>
        <div style={{ display: "flex", gap: "10px" }}>
          <button
            onClick={() => enviarComando(true)}
            disabled={cargando || ledEncendido}
            style={{
              flex: 1,
              padding: "12px",
              fontSize: "16px",
              fontWeight: "bold",
              background: ledEncendido ? "#0ea5e9" : "#bfdbfe",
              color: ledEncendido ? "white" : "#0369a1",
              border: "none",
              borderRadius: "6px",
              cursor: cargando || ledEncendido ? "not-allowed" : "pointer",
              opacity: cargando || ledEncendido ? 0.6 : 1,
            }}
          >
            Encender
          </button>

          <button
            onClick={() => enviarComando(false)}
            disabled={cargando || !ledEncendido}
            style={{
              flex: 1,
              padding: "12px",
              fontSize: "16px",
              fontWeight: "bold",
              background: !ledEncendido ? "#0ea5e9" : "#bfdbfe",
              color: !ledEncendido ? "white" : "#0369a1",
              border: "none",
              borderRadius: "6px",
              cursor: cargando || !ledEncendido ? "not-allowed" : "pointer",
              opacity: cargando || !ledEncendido ? 0.6 : 1,
            }}
          >
            Apagar
          </button>
        </div>
      </div>

      {/* Valores actuales */}
      <div style={{ display: "flex", gap: "20px", marginBottom: "30px" }}>
        <div style={{
          flex: 1,
          background: "white",
          padding: "20px",
          borderRadius: "8px",
          border: "2px solid #06b6d4",
          textAlign: "center"
        }}>
          <h3 style={{ margin: "0 0 10px 0", color: "#0369a1", fontSize: "16px" }}>Temperatura</h3>
          <p style={{ fontSize: "42px", margin: "0", color: "#0ea5e9", fontWeight: "bold" }}>
            {ultimo?.temperatura !== undefined ? ultimo.temperatura.toFixed(1) : "--"}
          </p>
          <p style={{ margin: "5px 0 0 0", color: "#0369a1", fontSize: "14px" }}>°C</p>
        </div>

        <div style={{
          flex: 1,
          background: "white",
          padding: "20px",
          borderRadius: "8px",
          border: "2px solid #06b6d4",
          textAlign: "center"
        }}>
          <h3 style={{ margin: "0 0 10px 0", color: "#0369a1", fontSize: "16px" }}>Humedad</h3>
          <p style={{ fontSize: "42px", margin: "0", color: "#0ea5e9", fontWeight: "bold" }}>
            {ultimo?.humedad !== undefined ? ultimo.humedad.toFixed(1) : "--"}
          </p>
          <p style={{ margin: "5px 0 0 0", color: "#0369a1", fontSize: "14px" }}>%</p>
        </div>
      </div>

      {/* Gráfico Temperatura */}
      <div style={{
        background: "white",
        padding: "20px",
        borderRadius: "8px",
        marginBottom: "30px",
        border: "2px solid #06b6d4"
      }}>
        <h2 style={{ margin: "0 0 15px 0", color: "#0369a1" }}>Temperatura</h2>
        <ResponsiveContainer width="100%" height={250}>
          <LineChart data={datos}>
            <CartesianGrid strokeDasharray="3 3" stroke="#bfdbfe" />
            <XAxis dataKey="time" stroke="#0369a1" />
            <YAxis stroke="#0369a1" />
            <Tooltip contentStyle={{ background: "#e0f2fe", border: "1px solid #0ea5e9" }} />
            <Legend />
            <Line
              type="monotone"
              dataKey="temperatura"
              stroke="#0ea5e9"
              dot={false}
              name="°C"
              strokeWidth={3}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Gráfico Humedad */}
      <div style={{
        background: "white",
        padding: "20px",
        borderRadius: "8px",
        border: "2px solid #06b6d4"
      }}>
        <h2 style={{ margin: "0 0 15px 0", color: "#0369a1" }}>Humedad</h2>
        <ResponsiveContainer width="100%" height={250}>
          <LineChart data={datos}>
            <CartesianGrid strokeDasharray="3 3" stroke="#bfdbfe" />
            <XAxis dataKey="time" stroke="#0369a1" />
            <YAxis stroke="#0369a1" />
            <Tooltip contentStyle={{ background: "#e0f2fe", border: "1px solid #0ea5e9" }} />
            <Legend />
            <Line
              type="monotone"
              dataKey="humedad"
              stroke="#06b6d4"
              dot={false}
              name="%"
              strokeWidth={3}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export default App;