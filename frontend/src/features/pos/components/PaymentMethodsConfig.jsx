import React, { useState, useEffect } from 'react';
import { apiFetch } from '../../../shared/api/apiClient';

const PaymentMethodsConfig = () => {
  const [methods, setMethods] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({});

  const loadMethods = async () => {
    setIsLoading(true);
    try {
      const data = await apiFetch('/pos/payment-methods');
      setMethods(data.sort((a, b) => a.sequence - b.sequence));
    } catch (e) { console.error(e); }
    setIsLoading(false);
  };

  useEffect(() => { loadMethods(); }, []);

  const moveItem = async (index, direction) => {
    if ((direction === -1 && index === 0) || (direction === 1 && index === methods.length - 1)) return;
    const newMethods = [...methods];
    const temp = newMethods[index];
    newMethods[index] = newMethods[index + direction];
    newMethods[index + direction] = temp;
    
    // Recalcular secuencias
    const payload = newMethods.map((m, i) => ({ id: m.id, sequence: i + 1 }));
    setMethods(newMethods);
    try { await apiFetch('/pos/payment-methods/reorder/batch', { method: 'PUT', body: JSON.stringify(payload) }); } 
    catch (e) { alert("Error reordenando"); loadMethods(); }
  };

  const handleEdit = (m) => { setEditingId(m.id); setEditForm(m); };
  
  const handleSaveEdit = async () => {
    try {
      await apiFetch(`/pos/payment-methods/${editingId}`, { method: 'PUT', body: JSON.stringify(editForm) });
      setEditingId(null);
      loadMethods();
    } catch (e) { alert("Error guardando"); }
  };

  const handleCreate = async () => {
    const name = prompt("Nombre del método (Ej: Billetera Z):");
    if(!name) return;
    try {
      await apiFetch('/pos/payment-methods', { 
        method: 'POST', 
        body: JSON.stringify({ name, type: 'custom', icon: '📱', allows_change: false, requires_reference: true, sequence: methods.length + 1 }) 
      });
      loadMethods();
    } catch (e) { alert("Error creando"); }
  };

  if (isLoading) return <div className="p-8 text-gray-500 font-bold">Cargando métodos...</div>;

  return (
    <div className="flex-1 p-8 overflow-y-auto w-full max-w-4xl mx-auto animate-in slide-in-from-bottom-4">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="text-2xl font-black text-gray-800">Métodos de Pago</h2>
          <p className="text-sm text-gray-500">Configura cómo cobran tus cajeros.</p>
        </div>
        <button onClick={handleCreate} className="bg-[#714B67] text-white px-4 py-2 rounded-lg font-bold shadow-sm">+ Nuevo Método</button>
      </div>

      <div className="space-y-3">
        {methods.map((m, idx) => (
          <div key={m.id} className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm flex items-center gap-4 transition-all">
            <div className="flex flex-col gap-1">
              <button onClick={() => moveItem(idx, -1)} className="text-gray-400 hover:text-[#714B67] bg-gray-50 rounded px-2 font-bold">▲</button>
              <button onClick={() => moveItem(idx, 1)} className="text-gray-400 hover:text-[#714B67] bg-gray-50 rounded px-2 font-bold">▼</button>
            </div>
            
            {editingId === m.id ? (
              <div className="flex-1 grid grid-cols-4 gap-4 items-center">
                <input type="text" value={editForm.icon} onChange={e=>setEditForm({...editForm, icon: e.target.value})} className="border p-2 rounded text-center w-16 text-xl" title="Emoji/Icono"/>
                <input type="text" value={editForm.name} onChange={e=>setEditForm({...editForm, name: e.target.value})} className="border p-2 rounded font-bold col-span-3"/>
                
                <label className="flex items-center gap-2 col-span-2 text-sm font-bold text-gray-600">
                  <input type="checkbox" checked={editForm.allows_change} onChange={e=>setEditForm({...editForm, allows_change: e.target.checked})} className="w-4 h-4 accent-[#714B67]"/>
                  Permite Vuelto (Maneja Efectivo)
                </label>
                <label className="flex items-center gap-2 col-span-2 text-sm font-bold text-gray-600">
                  <input type="checkbox" checked={editForm.requires_reference} onChange={e=>setEditForm({...editForm, requires_reference: e.target.checked})} className="w-4 h-4 accent-[#714B67]"/>
                  Exige Comprobante / Nro Ref.
                </label>
              </div>
            ) : (
              <div className="flex-1 flex items-center gap-4">
                <span className="text-3xl bg-gray-100 w-12 h-12 rounded-lg flex items-center justify-center">{m.icon}</span>
                <div>
                  <h3 className={`font-black text-lg ${!m.is_active && 'text-gray-400 line-through'}`}>{m.name}</h3>
                  <div className="flex gap-2 mt-1">
                    {m.allows_change && <span className="bg-green-100 text-green-700 text-[10px] font-bold px-2 py-0.5 rounded uppercase">Da Vuelto</span>}
                    {m.requires_reference && <span className="bg-blue-100 text-blue-700 text-[10px] font-bold px-2 py-0.5 rounded uppercase">Exige Ref.</span>}
                  </div>
                </div>
              </div>
            )}

            <div className="flex flex-col items-end gap-2 ml-4">
              {editingId === m.id ? (
                <button onClick={handleSaveEdit} className="bg-green-500 text-white font-bold px-4 py-2 rounded-lg shadow-sm">Guardar</button>
              ) : (
                <>
                  <button onClick={() => handleEdit(m)} className="text-blue-500 font-bold hover:underline text-sm">Editar Config</button>
                  <button onClick={async () => {
                    await apiFetch(`/pos/payment-methods/${m.id}`, { method: 'PUT', body: JSON.stringify({ is_active: !m.is_active }) });
                    loadMethods();
                  }} className={`text-xs font-bold ${m.is_active ? 'text-red-500' : 'text-green-500'} hover:underline`}>
                    {m.is_active ? 'Desactivar' : 'Activar'}
                  </button>
                </>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
export default PaymentMethodsConfig;