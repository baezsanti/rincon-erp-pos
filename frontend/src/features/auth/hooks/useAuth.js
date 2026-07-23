// ==============================================================================
// ARCHIVO: src/features/auth/hooks/useAuth.js
// DESCRIPCIÓN: Hook global para manejar sesión, tokens, empleados y roles.
// ==============================================================================
import { useState, useCallback } from 'react';
import { apiFetch } from '../../../shared/api/apiClient'; // 🌟 FIX FASE 4.1: Importamos cliente unificado

export const useAuth = (initialToken = null) => {
  const [token, setToken] = useState(initialToken || localStorage.getItem('token'));
  const [currentUser, setCurrentUser] = useState(null);
  const [users, setUsers] = useState([]); 
  const [roles, setRoles] = useState([]); 
  const [isLoading, setIsLoading] = useState(false);

  const fetchUsers = useCallback(async () => {
    if (!token) return;
    setIsLoading(true);
    try {
      // Usamos el apiClient. Ya inyecta los headers y el Bearer token automáticamente
      const data = await apiFetch('/base/users');
      setUsers(data);
    } catch (error) {
      console.error("Error de red cargando usuarios:", error);
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  const fetchRoles = useCallback(async () => {
    if (!token) return;
    try {
      const data = await apiFetch('/base/roles');
      setRoles(data);
    } catch (error) {
      console.error("Error cargando roles:", error);
    }
  }, [token]);

  const login = (newToken, userObj) => {
    localStorage.setItem('token', newToken);
    setToken(newToken);
    setCurrentUser(userObj);
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('role');
    localStorage.removeItem('userName');
    setToken(null);
    setCurrentUser(null);
    window.location.href = '/'; 
  };

  return {
    token,
    currentUser,
    users,
    roles,
    isLoading,
    fetchUsers,
    fetchRoles,
    login,
    logout
  };
};