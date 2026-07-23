// ==============================================================================
// ARCHIVO: src/pages/UsersPage.jsx
// DESCRIPCIÓN: Panel de Administración de Empleados y Permisos de Roles (RBAC)
// ==============================================================================
import React, { useState, useEffect } from 'react';
import { useAuth } from '../features/auth/hooks/useAuth';

const UsersPage = ({ token, onClose }) => {
  const { users, roles, fetchUsers, fetchRoles } = useAuth(token);
  const [activeTab, setActiveTab] = useState('users'); // 'users' o 'roles'
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // ESTADOS PARA USUARIOS
  const [editingUserId, setEditingUserId] = useState(null); 
  const [userFormData, setUserFormData] = useState({
    full_name: '', email: '', password: '', role_id: ''
  });

  // ESTADOS PARA ROLES
  const [selectedRole, setSelectedRole] = useState(null);

  useEffect(() => {
    if (token) {
      fetchUsers();
      fetchRoles();
    }
  }, [token, fetchUsers, fetchRoles]);

  // Alargar la carga inicial del combo si hay roles
  useEffect(() => {
    if (roles.length > 0 && !userFormData.role_id && !editingUserId) {
        setUserFormData(prev => ({ ...prev, role_id: roles[0].id }));
    }
  }, [roles]);

  // --- HANDLERS DE USUARIOS ---
  const handleUserChange = (e) => {
    setUserFormData({ ...userFormData, [e.target.name]: e.target.value });
  };

  const handleEditUserClick = (user) => {
    setEditingUserId(user.id);
    setUserFormData({
      full_name: user.full_name || '',
      email: user.email || '',
      password: '', 
      role_id: user.role_id || (roles.length > 0 ? roles[0].id : '')
    });
  };

  const handleCancelUserEdit = () => {
    setEditingUserId(null);
    setUserFormData({ full_name: '', email: '', password: '', role_id: roles.length > 0 ? roles[0].id : '' });
  };

  const handleUserSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    const isEditing = editingUserId !== null;
    const url = isEditing ? `/api/v1/base/users/${editingUserId}` : '/api/v1/base/users';
    
    try {
      const res = await fetch(url, {
        method: isEditing ? 'PUT' : 'POST',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(userFormData)
      });

      if (res.ok) {
        alert(isEditing ? "✅ Empleado actualizado" : "✅ Empleado creado");
        handleCancelUserEdit(); 
        fetchUsers(); 
      } else {
        const err = await res.json();
        alert(`❌ Error: ${err.detail || 'Operación fallida'}`);
      }
    } catch (error) { console.error("Error de red:", error); } 
    finally { setIsSubmitting(false); }
  };

  // --- HANDLERS DE ROLES ---
  const handleTogglePermission = (permKey) => {
      if(!selectedRole) return;
      setSelectedRole(prev => ({
          ...prev,
          permissions: {
              ...prev.permissions,
              [permKey]: !prev.permissions[permKey]
          }
      }));
  };

  const handleSaveRole = async () => {
      if(!selectedRole) return;
      setIsSubmitting(true);
      try {
        const res = await fetch(`/api/v1/base/roles/${selectedRole.id}/permissions`, {
            method: 'PUT',
            headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ permissions: selectedRole.permissions })
        });
        if (res.ok) {
            alert("✅ Permisos actualizados con éxito");
            fetchRoles();
        } else {
            alert("❌ Falló la actualización de permisos");
        }
      } catch (error) { console.error(error); }
      finally { setIsSubmitting(false); }
  };

  const PERMISSION_LABELS = {
      "can_manage_users": "Gestionar Usuarios y Roles",
      "can_manage_inventory": "Modificar Catálogo e Inventario",
      "can_manage_purchases": "Crear y Aprobar Órdenes de Compra",
      "can_view_financial_reports": "Ver Reportes Financieros y Contables",
      "can_reverse_accounting_entry": "Revertir Asientos Contables",
      "can_configure_pos": "Ajustar Cajas y Dispositivos",
      "can_apply_discounts": "Aplicar Descuentos Libres en Caja",
      "can_view_advanced_reports": "Ver Analíticas Avanzadas (Dashboard BI)",
      "can_manage_printers": "Configurar Impresoras (USB/Bluetooth)",
      "can_configure_business_type": "Modificar Perfil de Negocio (Bar/Retail)"
  };

  return (
    <div className="flex flex-col h-screen bg-gray-50 font-sans text-gray-800 animate-in fade-in duration-300">
      
      {/* HEADER COMPARTIDO */}
      <header className="bg-white border-b border-gray-300 px-6 py-4 flex items-center justify-between shadow-sm sticky top-0 z-10">
        <div className="flex items-center gap-6">
          <button onClick={onClose} className="text-gray-500 hover:text-gray-800 font-bold transition-colors">
            ← Volver al Menú
          </button>
          <div className="flex items-center gap-2">
            <span className="text-2xl">🧑‍🍳</span>
            <h1 className="text-xl font-black text-gray-800">Recursos Humanos</h1>
          </div>
        </div>
      </header>

      {/* TABS */}
      <div className="bg-white px-6 border-b border-gray-200">
        <div className="flex gap-6">
          <button onClick={() => setActiveTab('users')} className={`py-3 font-bold text-sm border-b-2 transition-colors ${activeTab === 'users' ? 'border-orange-500 text-orange-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
            Directorio de Empleados
          </button>
          <button onClick={() => setActiveTab('roles')} className={`py-3 font-bold text-sm border-b-2 transition-colors ${activeTab === 'roles' ? 'border-orange-500 text-orange-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
            Roles y Permisos
          </button>
        </div>
      </div>

      <main className="flex-1 flex overflow-hidden">
        {/* ========================================================= */}
        {/* TAB: USUARIOS */}
        {/* ========================================================= */}
        {activeTab === 'users' && (
            <>
              <aside className="w-96 bg-white border-r border-gray-300 p-6 shadow-sm overflow-y-auto">
                <h2 className="text-xl font-black text-gray-800 mb-6">{editingUserId ? 'Editar Empleado' : 'Nuevo Empleado'}</h2>
                <form onSubmit={handleUserSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Nombre Completo</label>
                    <input required type="text" name="full_name" value={userFormData.full_name} onChange={handleUserChange} className="w-full p-2 border border-gray-300 rounded focus:border-orange-500 outline-none" placeholder="Ej: Santiago Pérez" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Correo (Usuario)</label>
                    <input required type="email" name="email" value={userFormData.email} onChange={handleUserChange} className="w-full p-2 border border-gray-300 rounded focus:border-orange-500 outline-none" placeholder="santiago@empresa.com" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Contraseña {editingUserId && <span className="font-normal normal-case">(Opcional)</span>}</label>
                    <input required={!editingUserId} type="password" name="password" value={userFormData.password} onChange={handleUserChange} className="w-full p-2 border border-gray-300 rounded focus:border-orange-500 outline-none" placeholder="••••••••" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Rol en el Sistema</label>
                    <select required name="role_id" value={userFormData.role_id} onChange={handleUserChange} className="w-full p-2 border border-gray-300 rounded focus:border-orange-500 outline-none bg-white">
                      {roles.length === 0 && <option value="">Cargando roles...</option>}
                      {roles.map(r => <option key={r.id} value={r.id}>{r.name.toUpperCase()}</option>)}
                    </select>
                  </div>
                  <div className="pt-4 flex flex-col gap-2">
                    <button type="submit" disabled={isSubmitting || roles.length === 0} className="w-full bg-orange-500 hover:bg-orange-600 text-white font-bold py-3 px-4 rounded shadow-sm disabled:opacity-50">
                      {isSubmitting ? 'Guardando...' : (editingUserId ? 'Actualizar Empleado' : 'Crear Empleado')}
                    </button>
                    {editingUserId && (
                      <button type="button" onClick={handleCancelUserEdit} className="w-full bg-gray-100 hover:bg-gray-200 text-gray-600 font-bold py-2 px-4 rounded">Cancelar Edición</button>
                    )}
                  </div>
                </form>
              </aside>

              <div className="flex-1 p-8 overflow-y-auto">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {users.map(user => (
                    <div key={user.id} className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm flex items-center justify-between hover:shadow-md group">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center text-xl font-bold text-gray-500 border border-gray-200">
                          {user.full_name ? user.full_name.charAt(0).toUpperCase() : user.email.charAt(0).toUpperCase()}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-bold text-gray-800 truncate">{user.full_name || 'Sin Nombre'}</p>
                          <p className="text-xs text-gray-500 truncate mb-1">{user.email}</p>
                          <span className="bg-orange-100 text-orange-700 text-[10px] font-black uppercase px-2 py-0.5 rounded tracking-wider">
                            {user.role_name}
                          </span>
                        </div>
                      </div>
                      <button onClick={() => handleEditUserClick(user)} className="text-gray-400 hover:text-orange-500 font-bold opacity-0 group-hover:opacity-100 p-2">✏️</button>
                    </div>
                  ))}
                </div>
              </div>
            </>
        )}

        {/* ========================================================= */}
        {/* TAB: ROLES Y PERMISOS */}
        {/* ========================================================= */}
        {activeTab === 'roles' && (
            <>
               <aside className="w-72 bg-white border-r border-gray-300 shadow-sm flex flex-col">
                  <div className="p-4 bg-gray-50 border-b border-gray-200">
                      <h3 className="font-bold text-gray-700">Perfiles Existentes</h3>
                  </div>
                  <div className="flex-1 overflow-y-auto p-2 space-y-1">
                      {roles.map(r => (
                          <button 
                            key={r.id} 
                            onClick={() => setSelectedRole(r)}
                            className={`w-full text-left px-4 py-3 rounded text-sm font-semibold transition-colors ${selectedRole?.id === r.id ? 'bg-orange-500 text-white shadow-sm' : 'text-gray-600 hover:bg-gray-100'}`}
                          >
                              {r.name.toUpperCase()}
                          </button>
                      ))}
                  </div>
               </aside>
               
               <div className="flex-1 p-8 overflow-y-auto bg-gray-50">
                  {selectedRole ? (
                      <div className="bg-white max-w-3xl rounded-xl border border-gray-200 shadow-sm">
                          <div className="p-6 border-b border-gray-100 flex justify-between items-center">
                              <div>
                                  <h2 className="text-2xl font-black text-gray-800 uppercase tracking-tight">{selectedRole.name}</h2>
                                  <p className="text-xs text-gray-400 mt-1 font-mono">ID: {selectedRole.id}</p>
                              </div>
                              <button onClick={handleSaveRole} disabled={isSubmitting} className="bg-orange-500 hover:bg-orange-600 text-white font-bold py-2 px-6 rounded shadow disabled:opacity-50 transition-colors">
                                  {isSubmitting ? 'Guardando...' : 'Guardar Permisos'}
                              </button>
                          </div>
                          <div className="p-6">
                              <h3 className="text-sm font-bold text-gray-400 uppercase tracking-widest mb-4">Matriz de Acceso</h3>
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                  {Object.keys(PERMISSION_LABELS).map(key => (
                                      <label key={key} className={`flex items-center gap-3 p-4 border rounded-lg cursor-pointer transition-colors ${selectedRole.permissions[key] ? 'border-orange-500 bg-orange-50' : 'border-gray-200 hover:bg-gray-50'}`}>
                                          <input 
                                            type="checkbox" 
                                            checked={selectedRole.permissions[key] || false} 
                                            onChange={() => handleTogglePermission(key)}
                                            className="w-5 h-5 accent-orange-500" 
                                          />
                                          <span className={`text-sm font-bold ${selectedRole.permissions[key] ? 'text-orange-900' : 'text-gray-600'}`}>
                                              {PERMISSION_LABELS[key]}
                                          </span>
                                      </label>
                                  ))}
                              </div>
                          </div>
                      </div>
                  ) : (
                      <div className="h-full flex items-center justify-center text-gray-400">
                          <p className="text-lg font-bold">👈 Selecciona un rol para editar sus permisos</p>
                      </div>
                  )}
               </div>
            </>
        )}
      </main>
    </div>
  );
};

export default UsersPage;