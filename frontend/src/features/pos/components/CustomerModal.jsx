// ==============================================================================
// ARCHIVO: src/features/pos/components/CustomerModal.jsx
// DESCRIPCIÓN: Directorio de clientes desconectado con persistencia híbrida.
// ==============================================================================
import React, { useState, useEffect } from 'react';
import { db } from '../../../shared/db/database'; // Importamos la BD indexada

export const CustomerModal = ({ token, currentCustomerId, onSelect, onClose }) => {
  const [view, setView] = useState('list'); 
  const [search, setSearch] = useState('');
  const [customers, setCustomers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({ name: '', document_number: '', phone: '', email: '' });

  // 🌟 CARGA ESTRATEGIA OFFLINE-FIRST
  useEffect(() => {
    const loadLocalCustomers = async () => {
      try {
        setIsLoading(true);
        
        // 1. Intentamos leer la base de datos del almacenamiento local de inmediato
        const cachedCustomers = await db.customers.toArray();
        setCustomers(cachedCustomers);
        setIsLoading(false);

        // 2. Si hay internet, refrescamos en segundo plano para actualizar cambios externos
        if (navigator.onLine && token) {
          const res = await fetch('/api/v1/partners/', { headers: { 'Authorization': `Bearer ${token}` } });
          if (res.ok) {
            const freshData = await res.json();
            setCustomers(freshData);
            await db.customers.clear();
            await db.customers.bulkPut(freshData); // Actualizar caché local
          }
        }
      } catch (error) { 
        console.error("Error en CRM local, operando con caché:", error); 
        setIsLoading(false);
      }
    };
    if (view === 'list') loadLocalCustomers();
  }, [view, token]);

  const filtered = customers.filter(c => {
    const nameMatch = c.name?.toLowerCase().includes(search.toLowerCase());
    const docMatch = c.document_number?.includes(search) || c.ruc?.includes(search) || c.identification_number?.includes(search);
    return nameMatch || docMatch;
  });

  const handleCreateCustomer = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const response = await fetch('/api/v1/partners/', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formData.name, document_number: formData.document_number || null,
          phone: formData.phone || null, email: formData.email || null,
          is_customer: true, is_supplier: false
        })
      });

      if (response.ok) {
        const newCustomer = await response.json();
        
        // 🌟 INYECCIÓN INSTANTÁNEA: Guardar en IndexedDB al vuelo para usarlo ya mismo
        await db.customers.add(newCustomer);
        
        alert(`✅ Cliente ${newCustomer.name} registrado con éxito.`);
        onSelect(newCustomer); 
      } else {
        const errorData = await response.json();
        alert(`❌ Error: ${errorData.detail || 'Verifica los datos'}`);
      }
    } catch (error) {
       alert("Error de conexión. Verifica tu internet e intenta registrarlo de nuevo.");
    }
    finally { setIsSubmitting(false); }
  };

  const handleFormChange = (e) => setFormData({ ...formData, [e.target.name]: e.target.value });

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-[70] p-4 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl flex flex-col h-[80vh] overflow-hidden animate-in zoom-in-95">
        
        {view === 'list' && (
          <>
            <div className="flex items-center justify-between p-4 border-b border-gray-200 bg-gray-50">
              <div className="flex items-center gap-4">
                <button onClick={() => setView('create')} className="bg-[#714B67] hover:bg-[#5C3D54] text-white px-5 py-2.5 rounded-lg text-sm font-bold shadow-sm transition-colors">
                  + Nuevo Cliente
                </button>
                <span className="text-gray-700 font-black text-xl tracking-tight">Directorio de Clientes</span>
              </div>
              <div className="flex items-center bg-white border border-gray-300 rounded-lg px-3 w-80 shadow-inner focus-within:border-[#714B67] transition-all">
                <span className="text-gray-400">🔍</span>
                <input type="text" placeholder="Buscar por Nombre o RUC..." className="p-2.5 outline-none w-full text-sm font-medium" value={search} onChange={(e) => setSearch(e.target.value)} autoFocus />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto bg-white">
              {isLoading ? (
                <div className="flex justify-center items-center h-full text-gray-400"><span className="animate-spin text-4xl">⏳</span></div>
              ) : (
                <table className="w-full text-left text-sm">
                  <tbody>
                    {filtered.map(c => (
                      <tr key={c.id} className={`border-b border-gray-100 hover:bg-purple-50 transition-colors ${currentCustomerId === c.id ? 'bg-purple-50' : ''}`}>
                        <td className="p-4 w-1/3">
                            <div className="font-black text-gray-800 text-base">{c.name}</div>
                        </td>
                        <td className="p-4 text-gray-500 w-1/3">
                            <span className="bg-gray-100 px-2 py-1 rounded text-xs font-bold font-mono">
                                🆔 {c.document_number || c.ruc || c.identification_number || 'Sin Doc'}
                            </span>
                        </td>
                        <td className="p-4 text-gray-500 text-xs w-1/4">
                          {c.phone && <div className="font-medium text-gray-600">📞 {c.phone}</div>}
                          {c.email && <div className="truncate text-gray-400">✉️ {c.email}</div>}
                        </td>
                        <td className="p-4 text-right">
                           <button 
                               onClick={() => onSelect(c)}
                               className="px-6 py-2.5 bg-green-500 hover:bg-green-600 text-white rounded-lg font-black shadow-sm transition-transform active:scale-95 flex items-center justify-center gap-2 ml-auto"
                           >
                               ✅ Seleccionar
                           </button>
                        </td>
                      </tr>
                    ))}
                    {filtered.length === 0 && (
                      <tr><td colSpan="4" className="text-center p-12 text-gray-400 font-medium">No se encontraron clientes locales.</td></tr>
                    )}
                  </tbody>
                </table>
              )}
            </div>

            <div className="p-4 border-t border-gray-200 bg-gray-50 flex justify-end">
               <button onClick={onClose} className="px-8 py-3 bg-white border border-gray-300 rounded-lg font-bold text-gray-700 hover:bg-gray-100 shadow-sm">Cancelar</button>
            </div>
          </>
        )}

        {view === 'create' && (
          <form onSubmit={handleCreateCustomer} className="flex flex-col h-full bg-white">
            <div className="flex items-center justify-between p-6 border-b border-gray-200 bg-gray-50">
              <h2 className="text-2xl font-black text-gray-800">Crear Nuevo Cliente</h2>
              <button type="button" onClick={() => setView('list')} className="text-gray-400 hover:text-gray-800 font-bold text-2xl">&times;</button>
            </div>

            <div className="flex-1 p-8 overflow-y-auto">
              <div className="max-w-2xl mx-auto space-y-6">
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-2 tracking-wider">Nombre o Razón Social <span className="text-red-500">*</span></label>
                  <input required type="text" name="name" value={formData.name} onChange={handleFormChange} placeholder="Ej: Juan Pérez" className="w-full p-4 bg-gray-50 border border-gray-200 rounded-xl focus:border-[#714B67] text-xl font-black transition-all" autoFocus />
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-2 tracking-wider">RUC o Cédula</label>
                    <input type="text" name="document_number" value={formData.document_number} onChange={handleFormChange} placeholder="Ej: 1234567-8" className="w-full p-3 bg-gray-50 border border-gray-200 rounded-lg focus:border-[#714B67] outline-none font-bold text-gray-700" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-2 tracking-wider">Teléfono (WhatsApp)</label>
                    <input type="text" name="phone" value={formData.phone} onChange={handleFormChange} placeholder="Ej: 0981..." className="w-full p-3 bg-gray-50 border border-gray-200 rounded-lg focus:border-[#714B67] outline-none font-bold text-gray-700" />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-2 tracking-wider">Correo Electrónico</label>
                  <input type="email" name="email" value={formData.email} onChange={handleFormChange} placeholder="juan@ejemplo.com" className="w-full p-3 bg-gray-50 border border-gray-200 rounded-lg focus:border-[#714B67] outline-none font-bold text-gray-700" />
                </div>
              </div>
            </div>

            <div className="p-6 border-t border-gray-200 bg-gray-50 flex justify-end gap-4">
              <button type="button" onClick={() => setView('list')} className="px-8 py-3 text-gray-600 font-bold hover:bg-gray-200 rounded-xl">Descartar</button>
              <button type="submit" disabled={isSubmitting} className="px-8 py-3 bg-[#714B67] text-white font-black rounded-xl shadow-lg hover:bg-[#5C3D54] disabled:opacity-50">
                {isSubmitting ? 'Guardando...' : 'Guardar y Seleccionar'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};