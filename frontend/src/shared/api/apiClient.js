// ==============================================================================
// ARCHIVO: src/shared/api/apiClient.js
// DESCRIPCIÓN: Cliente HTTP centralizado. Usa el Proxy de Vite.
// ==============================================================================

const BASE_URL = "/api/v1";

export const apiFetch = async (endpoint, options = {}) => {
  const token = localStorage.getItem("token"); 

  const headers = {
    "Content-Type": "application/json",
    ...(token && { Authorization: `Bearer ${token}` }),
    ...options.headers,
  };

  const response = await fetch(`${BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    // 🔴 FIX FASE 4.2: INTERCEPTOR GLOBAL DE SEGURIDAD PARA TOKEN VENCIDO (401)
    if (response.status === 401) {
      console.warn("⚠️ Sesión expirada o token inválido. Redirigiendo al login...");
      localStorage.removeItem("token");
      localStorage.removeItem("role");
      localStorage.removeItem("userName");
      window.location.href = "/"; // Forzamos la recarga en la raíz
      return; 
    }

    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.detail || `Error HTTP: ${response.status}`);
  }

  if (response.status === 204) return null;
  
  return response.json();
};