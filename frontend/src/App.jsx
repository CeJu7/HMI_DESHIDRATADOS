import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";
import LoginScreen from "./screens/LoginScreen";
import Dashboard from "./screens/Dashboard";
import Configuracion from "./screens/Configuracion";
import Avisos from "./screens/Avisos";

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginScreen />} />
          <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
          <Route path="/configuracion" element={<ProtectedRoute role="admin"><Configuracion /></ProtectedRoute>} />
          <Route path="/avisos" element={<ProtectedRoute role="admin"><Avisos /></ProtectedRoute>} />
          <Route path="*" element={<Navigate to="/login" />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
