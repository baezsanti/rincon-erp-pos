// ==============================================================================
// ARCHIVO: src/pages/ContactsPage.jsx
// DESCRIPCIÓN: Módulo CRM (Directorio de Clientes) + Cuentas Corrientes (Fiados).
// ==============================================================================
import React, { useState, useEffect, useCallback } from 'react';
import { apiFetch } from '../shared/api/apiClient';

const ContactsPage = ({ token, onClose }) => {
  const [contacts, setContacts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  
  const [showModal, setShowModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  
  const [formData, setFormData] = useState({
    name: '', document_number: '', phone: '', email: '', is_customer: true, is_supplier: false
  });

  // 🌟 ESTADOS PARA CUENTAS CORRIENTES (FIADOS)
  const [showDebtModal, setShowDebtModal] = useState(false);
  const [activeContact, setActiveContact] = useState(null);
  const [debts, setDebts] = useState([]);
  const [payMethods, setPayMethods] = useState([]);
  const [payForm, setPayForm] = useState({ amount: '', payment_method_id: '', sale_id: null });
  const [isPaying, setIsPaying] = useState(false);

  const loadContacts = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await apiFetch('/partners/');
      setContacts(data || []);
    } catch (error) { console.error("Error:", error); } 
    finally { setIsLoading(false); }
  }, []);

  useEffect(() => { loadContacts(); }, [loadContacts]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name) return alert("El nombre es obligatorio.");

    const payload = {
      name: formData.name, document_number: formData.document_number.trim() || null,
      phone: formData.phone.trim() || null, email: formData.email.trim() || null,
      is_customer: formData.is_customer, is_supplier: formData.is_supplier
    };

    setIsSubmitting(true);
    try {
      await apiFetch('/partners/', { method: 'POST', body: JSON.stringify(payload) });
      alert("✅ Contacto registrado.");
      setShowModal(false);
      setFormData({ name: '', document_number: '', phone: '', email: '', is_customer: true, is_supplier: false });
      loadContacts(); 
    } catch (error) { alert(`❌ Error: ${error.message}`); } 
    finally { setIsSubmitting(false); }
  };

  // 🌟 LÓGICA DE APERTURA DE CUENTAS CORRIENTES
  const openDebtModal = async (contact) => {
    setActiveContact(contact);
    setShowDebtModal(true);
    setIsLoading(true);
    try {
        const [debtsData, methodsData] = await Promise.all([
            apiFetch(`/partners/${contact.id}/debts`),
            apiFetch('/pos/payment-methods')
        ]);
        setDebts(debtsData || []);
        // Filtramos el método de crédito, no puedes pagar una deuda con otra deuda
        const validMethods = (methodsData || []).filter(m => m.type !== 'credit');
        setPayMethods(validMethods);
        if (validMethods.length > 0) {
            setPayForm(prev => ({ ...prev, payment_method_id: validMethods[0].id }));
        }
    } catch(e) { alert("Error cargando estado de cuenta."); } 
    finally { setIsLoading(false); }
  };

  // 🌟 LÓGICA PARA ASENTAR EL PAGO
  const handlePayDebt = async (e) => {
      e.preventDefault();
      if(!payForm.amount || !payForm.payment_method_id || !payForm.sale_id) return alert("Completa los datos.");
      
      setIsPaying(true);
      try {
          await apiFetch(`/partners/${activeContact.id}/pay-debt`, {
              method: 'POST',
              body: JSON.stringify({
                  sale_id: payForm.sale_id,
                  amount: parseFloat(payForm.amount),
                  payment_method_id: payForm.payment_method_id
              })
          });
          alert("✅ Pago registrado correctamente.");
          setPayForm({ ...payForm, amount: '', sale_id: null });
          
          // Refrescamos la lista de deudas para ver si se vació
          const debtsData = await apiFetch(`/partners/${activeContact.id}/debts`);
          setDebts(debtsData || []);
      } catch(e) { alert("Error procesando el pago."); } 
      finally { setIsPaying(false); }
  }

  const filteredContacts = contacts.filter(c => 
    (c.name?.toLowerCase() || '').includes(searchQuery.toLowerCase()) || 
    (c.document_number || '').includes(searchQuery)
  );

  return (
    <div className="flex flex-col h-screen bg-[#F3F4F6] font-sans text-gray-800 absolute inset-0 z-50 animate-in fade-in">
      <header className="bg-white border-b border-gray-300 px-6 py-4 flex items-center justify-between shadow-sm sticky top-0 z-10">
        <div className="flex items-center gap-6">
          <button onClick={onClose} className="text-gray-500 hover:text-gray-800 font-bold transition-colors">← Volver al Dashboard</button>
          <div className="flex items-center gap-2">
            <span className="text-2xl">👥</span>
            <h1 className="text-xl font-black text-gray-800">Directorio de Contactos</h1>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <input type="text" placeholder="Buscar por nombre o RUC..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="w-64 p-2 bg-gray-100 border border-gray-200 rounded-lg outline-none focus:border-purple-400 focus:bg-white transition-all text-sm font-medium" />
          <button onClick={() => setShowModal(true)} className="px-5 py-2.5 bg-purple-600 hover:bg-purple-700 text-white text-sm font-black rounded-xl shadow-md transition-all scale-100 active:scale-95 flex items-center gap-2">
            <span>+</span> Nuevo Contacto
          </button>
        </div>
      </header>

      <main className="flex-1 p-8 overflow-auto flex justify-center">
        <div className="w-full max-w-6xl">
          {isLoading ? (
            <div className="flex justify-center items-center h-64 text-gray-400 font-bold animate-pulse">Cargando directorio...</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filteredContacts.length === 0 ? (
                <div className="col-span-full text-center py-20 text-gray-400">No se encontraron contactos.</div>
              ) : (
                filteredContacts.map(contact => (
                  <div key={contact.id} className="bg-white p-5 rounded-2xl shadow-sm border border-gray-200 hover:shadow-md transition-shadow group flex flex-col relative overflow-hidden">
                    <div className="absolute top-0 right-0 p-2 flex gap-1">
                       {contact.is_customer && <span className="bg-blue-100 text-blue-700 text-[9px] font-black px-1.5 py-0.5 rounded uppercase tracking-wider">Cliente</span>}
                       {contact.is_supplier && <span className="bg-teal-100 text-teal-700 text-[9px] font-black px-1.5 py-0.5 rounded uppercase tracking-wider">Prov</span>}
                    </div>

                    <div className="w-12 h-12 bg-purple-50 text-purple-600 rounded-full flex items-center justify-center text-xl font-black mb-4">
                      {contact.name.charAt(0).toUpperCase()}
                    </div>
                    <h3 className="font-black text-gray-800 text-lg leading-tight mb-1 truncate pr-16" title={contact.name}>{contact.name}</h3>
                    <p className="text-xs text-gray-500 font-mono mb-3">{contact.document_number || 'Sin Documento'}</p>
                    
                    <div className="mt-auto pt-3 border-t border-gray-100 space-y-1">
                      <p className="text-xs text-gray-600 truncate">📞 {contact.phone || '---'}</p>
                      <p className="text-xs text-gray-600 truncate">✉️ {contact.email || '---'}</p>
                    </div>

                    {/* 🌟 BOTÓN DE CUENTA CORRIENTE */}
                    <div className="mt-4 pt-3 border-t border-gray-100">
                        <button onClick={() => openDebtModal(contact)} className="w-full py-2.5 bg-orange-50 text-orange-600 hover:bg-orange-100 hover:text-orange-700 text-xs font-black rounded-lg transition-colors flex items-center justify-center gap-2 border border-orange-100">
                            🧾 Ver Cuenta Corriente
                        </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </main>

      {/* 🌟 MODAL DE CUENTAS CORRIENTES (FIADOS) */}
      {showDebtModal && activeContact && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[100] p-4 animate-in fade-in">
           <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl overflow-hidden animate-in zoom-in-95 flex flex-col max-h-[85vh]">
              <div className="bg-orange-50 p-6 border-b border-orange-100 flex justify-between items-center">
                 <div>
                   <h2 className="text-xl font-black text-orange-900">Estado de Cuenta (Fiados)</h2>
                   <p className="text-xs text-orange-600/70 font-bold uppercase mt-1">Cliente: {activeContact.name}</p>
                 </div>
                 <button onClick={() => setShowDebtModal(false)} className="text-orange-400 hover:text-orange-700 font-black text-2xl">✕</button>
              </div>
              
              <div className="p-6 overflow-y-auto flex-1 bg-gray-50">
                 {isLoading ? (
                    <div className="text-center py-10 text-gray-400 font-bold animate-pulse">Buscando comprobantes impagos...</div>
                 ) : debts.length === 0 ? (
                    <div className="text-center py-10">
                       <span className="text-6xl block mb-4">✨</span>
                       <h3 className="font-black text-gray-800 text-xl">Cliente al día</h3>
                       <p className="text-gray-500 text-sm mt-1">No registra deudas ni facturas pendientes de pago.</p>
                    </div>
                 ) : (
                    <div className="space-y-4">
                       {debts.map(d => (
                          <div key={d.id} className={`bg-white border p-5 rounded-xl shadow-sm flex flex-col md:flex-row justify-between items-center gap-4 transition-colors ${payForm.sale_id === d.id ? 'border-orange-500 ring-2 ring-orange-500/20' : 'border-gray-200'}`}>
                             <div className="flex-1 w-full text-left">
                                <h4 className="font-black text-gray-800 text-lg mb-1">{d.invoice_number}</h4>
                                <p className="text-xs text-gray-500 font-medium">Fecha: {d.date}</p>
                                <p className="text-xs text-gray-500 font-medium mt-1">Total Ticket: {d.total.toLocaleString()} Gs <span className="ml-2 text-green-600">(Abonó: {d.paid.toLocaleString()})</span></p>
                             </div>
                             <div className="text-right flex-shrink-0 w-full md:w-auto flex justify-between md:flex-col items-center md:items-end">
                                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">Saldo a Pagar</p>
                                <p className="text-2xl font-black text-red-600">{d.debt.toLocaleString()} Gs</p>
                             </div>
                             <button onClick={() => setPayForm({ ...payForm, sale_id: d.id, amount: d.debt })} className="w-full md:w-auto px-6 py-3 bg-green-500 hover:bg-green-600 text-white font-black rounded-lg shadow-sm transition-colors text-sm">
                                Registrar Pago
                             </button>
                          </div>
                       ))}
                    </div>
                 )}
              </div>

              {/* PANEL INFERIOR PARA PROCESAR EL COBRO */}
              {payForm.sale_id && (
                 <form onSubmit={handlePayDebt} className="p-6 border-t-4 border-gray-200 bg-white animate-in slide-in-from-bottom-4">
                    <div className="flex justify-between items-center mb-4">
                        <h4 className="font-black text-gray-800">Liquidación de Deuda</h4>
                        <span className="bg-gray-100 text-gray-600 text-xs font-bold px-2 py-1 rounded">Ticket: {debts.find(d=>d.id===payForm.sale_id)?.invoice_number}</span>
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                       <div>
                          <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Método con el que paga</label>
                          <select required value={payForm.payment_method_id} onChange={e => setPayForm({...payForm, payment_method_id: e.target.value})} className="w-full p-3 bg-gray-50 border border-gray-300 rounded-xl outline-none focus:border-orange-500 font-bold text-gray-700">
                             {payMethods.map(m => (
                                <option key={m.id} value={m.id}>{m.icon} {m.name}</option>
                             ))}
                          </select>
                       </div>
                       <div>
                          <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Monto que entrega (Gs)</label>
                          <input required type="number" min="1" max={debts.find(d=>d.id===payForm.sale_id)?.debt} value={payForm.amount} onChange={e => setPayForm({...payForm, amount: e.target.value})} className="w-full p-3 bg-white border border-gray-300 rounded-xl outline-none focus:border-orange-500 font-black text-orange-600 text-right text-lg" />
                       </div>
                       <div className="flex items-end gap-2">
                          <button type="submit" disabled={isPaying} className="flex-1 py-3 bg-gray-800 text-white font-black rounded-xl hover:bg-gray-900 disabled:opacity-50 transition-colors shadow-md">
                             {isPaying ? 'Cobrando...' : 'Confirmar Cobro'}
                          </button>
                       </div>
                    </div>
                    <button type="button" onClick={() => setPayForm({...payForm, sale_id: null})} className="mt-4 text-xs text-gray-400 font-bold hover:text-red-500 transition-colors uppercase">Cancelar Cobro</button>
                 </form>
              )}
           </div>
        </div>
      )}

      {/* MODAL DE CREACIÓN DE CONTACTO (Existente) */}
      {showModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[100] p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden animate-in zoom-in-95">
            <div className="bg-purple-50 p-6 border-b border-purple-100 flex justify-between items-center">
              <div>
                <h2 className="text-xl font-black text-purple-900">Crear Contacto</h2>
              </div>
              <button onClick={() => setShowModal(false)} className="text-purple-400 hover:text-purple-700 font-black text-xl">✕</button>
            </div>
            
            <form onSubmit={handleSubmit} className="p-6 space-y-4 bg-white">
              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Nombre Completo o Razón Social *</label>
                <input required type="text" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-purple-500 font-medium" placeholder="Ej: Juan Pérez" />
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Documento / RUC</label>
                  <input type="text" value={formData.document_number} onChange={e => setFormData({...formData, document_number: e.target.value})} className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-purple-500 font-mono text-sm" placeholder="Ej: 1234567-8" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Teléfono</label>
                  <input type="text" value={formData.phone} onChange={e => setFormData({...formData, phone: e.target.value})} className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-purple-500 text-sm" placeholder="Ej: 0981..." />
                </div>
              </div>

              <div className="pt-4 border-t border-gray-100">
                <label className="block text-xs font-bold text-gray-500 uppercase mb-3">Clasificación en el Sistema</label>
                <div className="flex gap-6">
                  <label className="flex items-center gap-2 cursor-pointer group">
                    <input type="checkbox" checked={formData.is_customer} onChange={e => setFormData({...formData, is_customer: e.target.checked})} className="w-5 h-5 text-purple-600 rounded border-gray-300 focus:ring-purple-500 cursor-pointer" />
                    <span className="font-bold text-gray-700">Es Cliente</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer group">
                    <input type="checkbox" checked={formData.is_supplier} onChange={e => setFormData({...formData, is_supplier: e.target.checked})} className="w-5 h-5 text-teal-600 rounded border-gray-300 focus:ring-teal-500 cursor-pointer" />
                    <span className="font-bold text-gray-700">Es Proveedor</span>
                  </label>
                </div>
              </div>

              <div className="pt-4 flex gap-3">
                <button type="button" onClick={() => setShowModal(false)} className="flex-1 py-3 bg-gray-100 text-gray-600 font-bold rounded-xl hover:bg-gray-200 transition-colors">Cancelar</button>
                <button type="submit" disabled={isSubmitting} className="flex-[2] py-3 bg-purple-600 text-white font-black rounded-xl shadow-md hover:bg-purple-700 transition-colors disabled:opacity-50">
                  {isSubmitting ? 'Guardando...' : 'Guardar Contacto'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ContactsPage;