// ==============================================================================
// ARCHIVO: src/pages/PurchasesPage.jsx
// DESCRIPCIÓN: Módulo de Compras a Proveedores (Draft -> Approved -> Received)
// ==============================================================================
import React, { useState, useEffect } from 'react';
import { apiFetch } from '../shared/api/apiClient';

const PurchasesPage = ({ token, onClose }) => {
  const [purchases, setPurchases] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);
  
  const [selectedPo, setSelectedPo] = useState(null);
  const [isCreating, setIsCreating] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isActionLoading, setIsActionLoading] = useState(false);

  const [formData, setFormData] = useState({ supplier_id: '', notes: '', lines: [] });

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [posData, partnersData, productsData] = await Promise.all([
        apiFetch('/purchases/'),
        apiFetch('/partners/'),
        apiFetch('/inventory/products/sync')
      ]);
      setPurchases(posData);
      const provs = partnersData.filter(p => p.is_supplier || !p.is_customer);
      setSuppliers(provs.length > 0 ? provs : partnersData); 
      setProducts(productsData);
    } catch (error) {
      console.error("Error cargando módulo de compras:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { if (token) loadData(); }, [token]);

  const handleAddLine = () => {
    setFormData({
      ...formData,
      lines: [...formData.lines, { product_id: '', qty: 1, unit_price: 0 }]
    });
  };

  const handleRemoveLine = (index) => {
    const newLines = [...formData.lines];
    newLines.splice(index, 1);
    setFormData({ ...formData, lines: newLines });
  };

  const handleLineChange = (index, field, value) => {
    const newLines = [...formData.lines];
    newLines[index][field] = value;
    
    if (field === 'product_id') {
      const prod = products.find(p => p.id === value);
      if (prod) newLines[index].unit_price = prod.cost || 0;
    }
    
    setFormData({ ...formData, lines: newLines });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (formData.lines.length === 0) return alert("Añade al menos un producto a la orden.");
    
    setIsActionLoading(true);
    try {
      const res = await apiFetch('/purchases/', {
        method: 'POST',
        body: JSON.stringify(formData)
      });
      alert(`✅ Orden de Compra ${res.order_number} creada en Borrador.`);
      setIsCreating(false);
      setFormData({ supplier_id: '', notes: '', lines: [] });
      loadData();
    } catch (error) {
      alert(`❌ Error al crear la orden: ${error.message}`);
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleAction = async (po_id, action) => {
    if (!window.confirm(`¿Estás seguro de ${action === 'approve' ? 'APROBAR' : 'RECIBIR'} esta orden?`)) return;
    
    setIsActionLoading(true);
    try {
      await apiFetch(`/purchases/${po_id}/${action}`, { method: 'POST' });
      alert(`✅ Orden actualizada correctamente.`);
      setSelectedPo(null);
      loadData();
    } catch (error) {
      alert(`❌ Error: ${error.message}`);
    } finally {
      setIsActionLoading(false);
    }
  };

  const getStatusBadge = (status) => {
    switch(status) {
      case 'draft': return <span className="bg-gray-100 text-gray-600 px-2 py-1 rounded text-xs font-bold uppercase">Borrador</span>;
      case 'approved': return <span className="bg-blue-100 text-blue-700 px-2 py-1 rounded text-xs font-bold uppercase">Aprobado</span>;
      case 'received': return <span className="bg-green-100 text-green-700 px-2 py-1 rounded text-xs font-bold uppercase">Recibido</span>;
      default: return <span className="bg-red-100 text-red-700 px-2 py-1 rounded text-xs font-bold uppercase">{status}</span>;
    }
  };

  const totalDraft = formData.lines.reduce((acc, line) => acc + (Number(line.qty) * Number(line.unit_price)), 0);

  return (
    <div className="flex h-screen bg-gray-50 font-sans text-gray-800">
      
      {/* SIDEBAR: Lista de Órdenes */}
      <aside className="w-80 bg-white border-r border-gray-300 flex flex-col shadow-sm z-10">
        <div className="p-4 border-b border-gray-200 bg-gray-50 flex items-center justify-between">
          <button onClick={onClose} className="text-gray-500 hover:text-gray-800 font-bold">← Menú</button>
          <button 
            onClick={() => { setIsCreating(true); setSelectedPo(null); }}
            className="px-3 py-1.5 bg-teal-600 hover:bg-teal-700 text-white text-sm font-bold rounded shadow transition-colors"
          >
            + Nueva Orden
          </button>
        </div>
        <div className="p-4 border-b border-gray-200">
            <h2 className="font-black text-gray-700">Órdenes de Compra</h2>
        </div>
        
        <div className="flex-1 overflow-y-auto p-2 space-y-2">
          {isLoading ? (
            <div className="text-center py-10 text-gray-400">⏳ Cargando...</div>
          ) : purchases.length === 0 ? (
            <div className="text-center py-10 text-gray-400 text-sm">No hay compras registradas</div>
          ) : (
            purchases.map(po => (
              <div 
                key={po.id} 
                onClick={() => { setSelectedPo(po); setIsCreating(false); }}
                className={`p-4 rounded-xl cursor-pointer border-2 transition-all ${selectedPo?.id === po.id ? 'border-teal-500 bg-teal-50' : 'border-transparent bg-white hover:border-gray-200 shadow-sm'}`}
              >
                <div className="flex justify-between items-center mb-1">
                    <span className="font-black text-gray-800">{po.order_number}</span>
                    {getStatusBadge(po.status)}
                </div>
                <div className="flex justify-between items-end mt-2">
                    <span className="text-xs text-gray-500 font-bold">{new Date(po.created_at).toLocaleDateString()}</span>
                    <span className="font-bold text-teal-700">{(po.total_amount || 0).toLocaleString('es-PY')} Gs</span>
                </div>
              </div>
            ))
          )}
        </div>
      </aside>

      {/* PANEL PRINCIPAL: Detalles o Creación */}
      <main className="flex-1 overflow-y-auto bg-gray-100 p-8 flex justify-center">
        
        {!isCreating && !selectedPo && (
            <div className="flex flex-col items-center justify-center text-gray-400 h-full">
                <span className="text-6xl mb-4 opacity-50">🛒</span>
                <h2 className="text-xl font-bold">Módulo de Compras a Proveedores</h2>
                <p className="text-sm">Selecciona una orden del panel izquierdo o crea una nueva.</p>
            </div>
        )}

        {/* VISTA DE DETALLE (Blindada contra nulos) */}
        {selectedPo && !isCreating && (
          <div className="bg-white max-w-4xl w-full rounded-2xl shadow-sm border border-gray-200 overflow-hidden h-max animate-in fade-in zoom-in-95">
             <div className="p-6 border-b border-gray-200 bg-gray-50 flex justify-between items-center">
                 <div>
                     <h2 className="text-2xl font-black text-gray-800 tracking-tight">{selectedPo.order_number}</h2>
                     <p className="text-sm text-gray-500 mt-1">
                       Proveedor ID: <span className="font-mono text-xs">{selectedPo.supplier_id ? String(selectedPo.supplier_id).split('-')[0] : 'Sin Proveedor Asignado'}</span>
                     </p>
                 </div>
                 <div className="flex items-center gap-4">
                     {getStatusBadge(selectedPo.status)}
                     
                     {selectedPo.status === 'draft' && (
                         <button onClick={() => handleAction(selectedPo.id, 'approve')} disabled={isActionLoading} className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg shadow-sm transition-colors disabled:opacity-50">
                             Aprobar Orden
                         </button>
                     )}
                     {selectedPo.status === 'approved' && (
                         <button onClick={() => handleAction(selectedPo.id, 'receive')} disabled={isActionLoading} className="px-5 py-2.5 bg-green-600 hover:bg-green-700 text-white font-bold rounded-lg shadow-sm transition-colors disabled:opacity-50 flex items-center gap-2">
                             <span>📦</span> Recibir Mercadería
                         </button>
                     )}

                     {(selectedPo.status === 'draft' || selectedPo.status === 'approved') && (
                             <button onClick={() => handleAction(selectedPo.id, 'cancel')} disabled={isActionLoading} className="px-4 py-2 text-red-600 hover:bg-red-50 font-bold rounded-lg transition-colors disabled:opacity-50">
                                 Anular
                             </button>
                     )}


                 </div>
             </div>
             
             <div className="p-6">
                 <table className="w-full text-left border-collapse">
                     <thead>
                         <tr className="border-b-2 border-gray-200 text-xs uppercase tracking-wider text-gray-500">
                             <th className="py-3">Producto</th>
                             <th className="py-3 text-center">Cantidad</th>
                             <th className="py-3 text-right">Costo Unit.</th>
                             <th className="py-3 text-right">Subtotal</th>
                         </tr>
                     </thead>
                     <tbody className="divide-y divide-gray-100">
                         {selectedPo.lines && selectedPo.lines.length > 0 ? (
                           selectedPo.lines.map(line => {
                               const productRef = products.find(p => p.id === line.product_id);
                               
                               // Extraer nombre de forma segura y legible
                               const displayName = productRef 
                                    ? (productRef.template?.name || productRef.name || productRef.sku || "Producto sin nombre") 
                                    : (line.product_name || 'Desconocido');

                               return (
                                   <tr key={line.id} className="hover:bg-gray-50">
                                       <td className="py-4 font-bold text-gray-800">{displayName}</td>
                                       <td className="py-4 text-center font-mono">{line.qty || line.quantity || 0}</td>
                                       <td className="py-4 text-right text-gray-600">{(line.unit_price || 0).toLocaleString()}</td>
                                       <td className="py-4 text-right font-black text-teal-700">{(line.subtotal || 0).toLocaleString()} Gs</td>
                                   </tr>
                               );
                           })
                         ) : (
                             <tr>
                               <td colSpan="4" className="py-8 text-center text-gray-400 font-medium">No hay detalles o productos para esta orden.</td>
                             </tr>
                         )}
                     </tbody>
                 </table>
                 <div className="mt-6 pt-4 border-t-2 border-gray-800 flex justify-between items-center">
                     <span className="text-xl font-black text-gray-800">TOTAL ORDEN:</span>
                     <span className="text-3xl font-black text-teal-700">{(selectedPo.total_amount || 0).toLocaleString()} Gs</span>
                 </div>
             </div>
          </div>
        )}

        {/* VISTA DE CREACIÓN (FORMULARIO) */}
        {isCreating && (
          <form onSubmit={handleSubmit} className="bg-white max-w-4xl w-full rounded-2xl shadow-sm border border-gray-200 overflow-hidden h-max animate-in fade-in zoom-in-95">
             <div className="p-6 border-b border-gray-200 bg-teal-50 flex justify-between items-center">
                 <h2 className="text-2xl font-black text-teal-900 tracking-tight">Nueva Orden de Compra</h2>
                 <button type="submit" disabled={isActionLoading} className="px-6 py-3 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-lg shadow-sm transition-colors disabled:opacity-50">
                     {isActionLoading ? 'Guardando...' : 'Guardar Borrador'}
                 </button>
             </div>
             
             <div className="p-6 space-y-6">
                <div className="grid grid-cols-2 gap-6">
                    <div>
                        <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Proveedor *</label>
                        <select required value={formData.supplier_id} onChange={(e) => setFormData({...formData, supplier_id: e.target.value})} className="w-full p-3 bg-gray-50 border border-gray-300 rounded-lg outline-none focus:border-teal-500">
                            <option value="">Selecciona un proveedor...</option>
                            {suppliers.map(s => <option key={s.id} value={s.id}>{s.name} {s.document_number ? `(${s.document_number})` : ''}</option>)}
                        </select>
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Notas Ref. (Opcional)</label>
                        <input type="text" value={formData.notes} onChange={(e) => setFormData({...formData, notes: e.target.value})} placeholder="Ej: Pedido urgente por reposición" className="w-full p-3 bg-gray-50 border border-gray-300 rounded-lg outline-none focus:border-teal-500" />
                    </div>
                </div>

                <div>
                    <div className="flex justify-between items-center mb-4 border-b pb-2">
                        <h3 className="font-bold text-gray-800">Líneas de Compra</h3>
                        <button type="button" onClick={handleAddLine} className="text-teal-600 font-bold text-sm hover:underline">+ Agregar Producto</button>
                    </div>
                    
                    <div className="space-y-3">
                        {formData.lines.map((line, idx) => (
                            <div key={idx} className="flex gap-4 items-center bg-gray-50 p-3 rounded-lg border border-gray-200">
                                <div className="flex-1">
                                    <select required value={line.product_id} onChange={(e) => handleLineChange(idx, 'product_id', e.target.value)} className="w-full p-2 bg-white border border-gray-300 rounded outline-none focus:border-teal-500 font-bold text-gray-700">
                                        <option value="">Seleccionar Producto...</option>
                                        {products.map(p => (
                                          <option key={p.id} value={p.id}>
                                            {p.template?.name || p.name || 'Sin nombre'} {p.sku ? `[${p.sku}]` : ''}
                                          </option>
                                        ))}
                                    </select>
                                </div>
                                <div className="w-24">
                                    <input required type="number" min="0.01" step="0.01" placeholder="Cant." value={line.qty} onChange={(e) => handleLineChange(idx, 'qty', e.target.value)} className="w-full p-2 border border-gray-300 rounded text-center outline-none focus:border-teal-500" />
                                </div>
                                <div className="w-32">
                                    <input required type="number" min="0" step="0.01" placeholder="Costo Unit." value={line.unit_price} onChange={(e) => handleLineChange(idx, 'unit_price', e.target.value)} className="w-full p-2 border border-gray-300 rounded text-right outline-none focus:border-teal-500" />
                                </div>
                                <div className="w-32 text-right font-black text-gray-800">
                                    {((Number(line.qty) || 0) * (Number(line.unit_price) || 0)).toLocaleString()}
                                </div>
                                <button type="button" onClick={() => handleRemoveLine(idx)} className="text-red-400 hover:text-red-600 font-black px-2">X</button>
                            </div>
                        ))}
                        {formData.lines.length === 0 && <p className="text-center text-sm text-gray-400 py-4">Haz clic en "+ Agregar Producto" para armar tu pedido.</p>}
                    </div>
                </div>

                {formData.lines.length > 0 && (
                    <div className="flex justify-end pt-4 border-t border-gray-200">
                        <div className="text-right">
                            <span className="text-xs font-bold text-gray-400 uppercase tracking-widest block">Total Proyectado</span>
                            <span className="text-4xl font-black text-teal-700">{totalDraft.toLocaleString()} Gs</span>
                        </div>
                    </div>
                )}
             </div>
          </form>
        )}

      </main>
    </div>
  );
};

export default PurchasesPage;