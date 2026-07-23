// ==============================================================================
// ARCHIVO: src/pages/ConfigPage.jsx
// DESCRIPCIÓN: Panel Administrativo de Configuración de POS (Wizard y Hardware)
// ==============================================================================
import React, { useState, useEffect } from 'react';
import { useAuth } from '../features/auth/hooks/useAuth';
import { apiFetch } from '../shared/api/apiClient';
import PaymentMethodsConfig from '../features/pos/components/PaymentMethodsConfig';

const ConfigPage = ({ token }) => {
  const { users, fetchUsers } = useAuth(token);
  const [activeTab, setActiveTab] = useState('pos'); // pos | payments | hardware
  const [configs, setConfigs] = useState([]);
  const [businessTypes, setBusinessTypes] = useState([]);
  
  const [selectedConfig, setSelectedConfig] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  
  // Estado para el Wizard (Creación Odoo-Style)
  const [showWizard, setShowWizard] = useState(false);
  const [wizardData, setWizardData] = useState({ name: '', business_type: 'retail' });

  const fetchInitialData = async () => {
    try {
      const [confData, bizData] = await Promise.all([
        apiFetch('/pos/configs'),
        apiFetch('/pos/business-types')
      ]);
      setConfigs(confData);
      setBusinessTypes(bizData);
      if (confData.length > 0 && !selectedConfig) setSelectedConfig(confData[0]);
    } catch (error) { console.error("Error:", error); }
  };

  useEffect(() => {
    if (token) { fetchInitialData(); fetchUsers(); }
  }, [token, fetchUsers]);

  const handleChange = (field, value) => setSelectedConfig(prev => ({ ...prev, [field]: value }));

  const handleCreateWizard = async () => {
    if (!wizardData.name) return alert("Ponle un nombre a tu caja.");
    try {
      const newConfig = await apiFetch('/pos/configs', { 
        method: 'POST', 
        body: JSON.stringify({ 
          name: wizardData.name, 
          business_type: wizardData.business_type,
          is_restaurant: wizardData.business_type === 'restaurant'
        }) 
      });
      setConfigs([...configs, newConfig]);
      setSelectedConfig(newConfig);
      setShowWizard(false);
      setWizardData({ name: '', business_type: 'retail' });
    } catch (e) { alert("Error creando el Punto de Venta"); }
  };

  const handleSave = async () => {
    if (!selectedConfig) return;
    setIsSaving(true);
    try {
      const { id, tenant_id, created_at, updated_at, ...safePayload } = selectedConfig;
      await apiFetch(`/pos/configs/${selectedConfig.id}`, { method: 'PUT', body: JSON.stringify(safePayload) });
      alert("✅ Configuración guardada exitosamente");
      fetchInitialData(); 
    } catch (e) { alert("Error crítico guardando"); } 
    finally { setIsSaving(false); }
  };

  const testPrint = async () => {
    // Usamos una importación dinámica para evitar problemas circulares
    const { printTicketReal } = await import('../shared/utils/printerManager.js');
    const dummySale = {
        invoice_number: "PRUEBA-000",
        cashier_name: "Técnico ERP",
        total_amount: 150000,
        lines: [{ name: "Servicio de Configuración", quantity: 1, unit_price: 150000, subtotal: 150000 }]
    };
    printTicketReal(dummySale, { name: "TEST HARDWARE", ruc: "000", address: "Local" }, selectedConfig);
  };

  return (
    <div className="flex flex-col h-screen bg-[#F3F4F6] font-sans text-gray-800 animate-in fade-in">
      <header className="bg-white border-b border-gray-300 px-6 py-4 flex items-center justify-between shadow-sm sticky top-0 z-10">
        <div className="flex items-center gap-6">
          <button onClick={() => window.location.href = "/"} className="text-gray-500 hover:text-gray-800 font-bold transition-colors">← Volver al Dashboard</button>
          <div className="flex items-center gap-2">
            <span className="text-2xl">⚙️</span>
            <h1 className="text-xl font-black text-gray-800">Ajustes de Sistema POS</h1>
          </div>
        </div>
      </header>

      <div className="bg-white px-6 border-b border-gray-200">
        <div className="flex gap-6">
          <button onClick={() => setActiveTab('pos')} className={`py-3 font-bold text-sm border-b-2 transition-colors ${activeTab === 'pos' ? 'border-[#714B67] text-[#714B67]' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>Puntos de Venta</button>
          <button onClick={() => setActiveTab('hardware')} className={`py-3 font-bold text-sm border-b-2 transition-colors ${activeTab === 'hardware' ? 'border-[#714B67] text-[#714B67]' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>Hardware / Impresoras</button>
          <button onClick={() => setActiveTab('payments')} className={`py-3 font-bold text-sm border-b-2 transition-colors ${activeTab === 'payments' ? 'border-[#714B67] text-[#714B67]' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>Métodos de Pago</button>
        </div>
      </div>

      <main className="flex-1 overflow-hidden bg-gray-50 flex">
        {/* TABS DE POS y HARDWARE COMPARTEN LA BARRA LATERAL */}
        {(activeTab === 'pos' || activeTab === 'hardware') && (
          <>
            <aside className="w-72 bg-white border-r border-gray-300 flex flex-col z-10">
              <div className="p-4 bg-gray-50 border-b flex justify-between items-center">
                <h2 className="font-bold text-gray-700">Cajas Registradoras</h2>
                <button onClick={() => setShowWizard(true)} className="px-3 py-1 bg-white border border-gray-300 text-gray-700 text-xs font-bold rounded hover:bg-gray-100 shadow-sm">+ Crear</button>
              </div>
              <div className="flex-1 overflow-y-auto p-2">
                {configs.map(c => (
                  <button key={c.id} onClick={() => setSelectedConfig(c)} className={`w-full text-left px-4 py-3 rounded text-sm font-bold flex flex-col ${selectedConfig?.id === c.id ? 'bg-[#714B67] text-white shadow-sm' : 'text-gray-600 hover:bg-gray-100'}`}>
                    <span>{c.name}</span>
                    <span className="text-[10px] font-normal opacity-80 uppercase tracking-widest mt-1">Perfil: {c.business_type}</span>
                  </button>
                ))}
              </div>
            </aside>
            
            <div className="flex-1 overflow-y-auto p-8 relative">
               {selectedConfig ? (
                 <div className="max-w-4xl mx-auto bg-white p-8 rounded-2xl shadow-sm border border-gray-200 space-y-8 animate-in slide-in-from-bottom-4">
                    <div className="flex justify-between items-center border-b pb-4">
                        <div>
                            <h2 className="text-3xl font-black text-gray-800 tracking-tight">{selectedConfig.name}</h2>
                            <p className="text-sm font-bold text-gray-400 uppercase mt-1">Configuración del Perfil: {selectedConfig.business_type}</p>
                        </div>
                        <button onClick={handleSave} disabled={isSaving} className="px-8 py-3 bg-[#714B67] text-white font-black rounded-lg shadow-md disabled:opacity-50 hover:bg-[#5C3D54] transition-colors">{isSaving ? 'Guardando...' : 'Guardar Cambios'}</button>
                    </div>

                    {/* VISTA 1: CONFIGURACIÓN GENERAL */}
                    {activeTab === 'pos' && (
                        <div className="space-y-8">
                            <section className="bg-gray-50 p-6 rounded-xl border border-gray-200">
                                <h3 className="text-lg font-black text-gray-800 mb-4">Ajustes Generales</h3>
                                <div className="grid grid-cols-2 gap-6">
                                    <div>
                                        <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Nombre</label>
                                        <input type="text" value={selectedConfig.name} onChange={(e) => handleChange('name', e.target.value)} className="w-full p-3 border border-gray-300 rounded-lg focus:border-[#714B67] outline-none font-bold text-gray-700"/>
                                    </div>
                                    <div className="flex items-center gap-6 pt-5">
                                        <label className="flex items-center gap-2 cursor-pointer font-bold text-gray-700">
                                            <input type="checkbox" checked={selectedConfig.is_active} onChange={(e) => handleChange('is_active', e.target.checked)} className="w-5 h-5 accent-[#714B67]"/> Activa
                                        </label>
                                        <label className="flex items-center gap-2 cursor-pointer font-bold text-gray-700">
                                            <input type="checkbox" checked={selectedConfig.require_pin_login} onChange={(e) => handleChange('require_pin_login', e.target.checked)} className="w-5 h-5 accent-[#714B67]"/> Exigir PIN Cajero
                                        </label>
                                    </div>
                                </div>
                            </section>

                            <section className="bg-gray-50 p-6 rounded-xl border border-gray-200">
                                <h3 className="text-lg font-black text-gray-800 mb-4">Control de Operaciones</h3>
                                <div className="grid grid-cols-2 gap-6">
                                    <div>
                                        <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Cajero Fijo (Opcional)</label>
                                        <select value={selectedConfig.assigned_user_id || ''} onChange={(e) => handleChange('assigned_user_id', e.target.value)} className="w-full p-3 border border-gray-300 rounded-lg outline-none font-bold text-gray-700">
                                            <option value="">Cualquier empleado puede abrirla</option>
                                            {users.map(u => <option key={u.id} value={u.id}>{u.full_name || u.email}</option>)}
                                        </select>
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-xs font-bold text-gray-500 uppercase mb-1" title="Para facturación electrónica">Nro Establecimiento</label>
                                            <input type="text" value={selectedConfig.establishment_code || '001'} onChange={(e) => handleChange('establishment_code', e.target.value)} className="w-full p-3 border border-gray-300 rounded-lg font-mono text-center outline-none"/>
                                        </div>
                                        <div>
                                            <label className="block text-xs font-bold text-gray-500 uppercase mb-1" title="Para facturación electrónica">Punto de Emisión</label>
                                            <input type="text" value={selectedConfig.emission_point_code || '001'} onChange={(e) => handleChange('emission_point_code', e.target.value)} className="w-full p-3 border border-gray-300 rounded-lg font-mono text-center outline-none"/>
                                        </div>
                                    </div>
                                </div>
                            </section>

                            {/* SECCIONES CONDICIONALES SEGÚN TIPO DE NEGOCIO */}
                            {selectedConfig.business_type === 'restaurant' && (
                                <section className="bg-orange-50 p-6 rounded-xl border border-orange-200">
                                    <h3 className="text-lg font-black text-orange-900 mb-4">🍴 Módulo Restaurante Activo</h3>
                                    <div className="flex gap-6">
                                        <label className="flex items-center gap-2 font-bold text-orange-800"><input type="checkbox" checked className="w-5 h-5 accent-orange-600"/> Gestión de Mesas</label>
                                        <label className="flex items-center gap-2 font-bold text-orange-800"><input type="checkbox" checked={selectedConfig.enable_qr_kiosk} onChange={e => handleChange('enable_qr_kiosk', e.target.checked)} className="w-5 h-5 accent-orange-600"/> Pedidos por Código QR</label>
                                    </div>
                                </section>
                            )}

                            {selectedConfig.business_type === 'pharmacy' && (
                                <section className="bg-teal-50 p-6 rounded-xl border border-teal-200">
                                    <h3 className="text-lg font-black text-teal-900 mb-4">⚕️ Módulo Farmacia Activo</h3>
                                    <div className="flex gap-6">
                                        <label className="flex items-center gap-2 font-bold text-teal-800"><input type="checkbox" checked className="w-5 h-5 accent-teal-600"/> Control de Lotes y Vencimientos</label>
                                        <label className="flex items-center gap-2 font-bold text-teal-800"><input type="checkbox" checked className="w-5 h-5 accent-teal-600"/> Bloquear venta de producto vencido</label>
                                    </div>
                                </section>
                            )}
                        </div>
                    )}

                    {/* VISTA 2: HARDWARE E IMPRESORAS */}
                    {activeTab === 'hardware' && (
                        <div className="space-y-6">
                            <div className="bg-blue-50 border border-blue-200 p-6 rounded-xl">
                                <h3 className="text-xl font-black text-blue-900 mb-2">Conexión de Impresora Térmica</h3>
                                <p className="text-sm text-blue-700 mb-6">El sistema usa WebSerial y WebBluetooth para conectarse directamente a tu impresora sin necesidad de instalar drivers en Windows o Android.</p>
                                
                                <div className="grid grid-cols-2 gap-6">
                                    <label className={`p-4 border-2 rounded-xl cursor-pointer transition-all ${selectedConfig.printer_transport === 'usb' ? 'border-blue-600 bg-white shadow-md' : 'border-blue-200 bg-blue-50/50 opacity-70'}`}>
                                        <div className="flex items-center gap-3">
                                            <input type="radio" name="transport" value="usb" checked={selectedConfig.printer_transport === 'usb'} onChange={() => handleChange('printer_transport', 'usb')} className="w-5 h-5 accent-blue-600"/>
                                            <span className="text-2xl">🔌</span>
                                            <span className="font-bold text-gray-800 text-lg">Cable USB</span>
                                        </div>
                                        <p className="text-xs text-gray-500 mt-2 ml-8">Requiere Google Chrome o Edge. Soporta cajón de dinero.</p>
                                    </label>
                                    
                                    <label className={`p-4 border-2 rounded-xl cursor-pointer transition-all ${selectedConfig.printer_transport === 'bluetooth' ? 'border-blue-600 bg-white shadow-md' : 'border-blue-200 bg-blue-50/50 opacity-70'}`}>
                                        <div className="flex items-center gap-3">
                                            <input type="radio" name="transport" value="bluetooth" checked={selectedConfig.printer_transport === 'bluetooth'} onChange={() => handleChange('printer_transport', 'bluetooth')} className="w-5 h-5 accent-blue-600"/>
                                            <span className="text-2xl">📶</span>
                                            <span className="font-bold text-gray-800 text-lg">Bluetooth (BLE)</span>
                                        </div>
                                        <p className="text-xs text-gray-500 mt-2 ml-8">Ideal para tablets Android e impresoras portátiles 58mm/80mm.</p>
                                    </label>
                                    {/* OPCIÓN PLAN B: NAVEGADOR WEB */}
                                    <label className={`p-4 border-2 rounded-xl cursor-pointer transition-all md:col-span-2 ${selectedConfig.printer_transport === 'browser' ? 'border-blue-600 bg-white shadow-md' : 'border-blue-200 bg-blue-50/50 opacity-70'}`}>
                                        <div className="flex items-center gap-3">
                                            <input type="radio" name="transport" value="browser" checked={selectedConfig.printer_transport === 'browser'} onChange={() => handleChange('printer_transport', 'browser')} className="w-5 h-5 accent-blue-600"/>
                                            <span className="text-2xl">🖨️</span>
                                            <span className="font-bold text-gray-800 text-lg">Navegador Web (Plan B - Recomendado)</span>
                                        </div>
                                        <p className="text-xs text-gray-500 mt-2 ml-8">
                                            No requiere configurar Puertos COM ni drivers especiales. Abre la ventana de impresión nativa de Chrome. Ideal si tu impresora térmica ya funciona en Windows.
                                        </p>
                                    </label>
                                </div>
                                
                                <div className="mt-6 flex justify-end gap-4 border-t border-blue-200 pt-6">
                                    <button onClick={testPrint} className="bg-white border border-blue-300 text-blue-800 font-bold px-6 py-3 rounded-lg shadow-sm hover:bg-blue-100 transition-colors flex items-center gap-2">
                                        🖨️ Probar Conexión e Imprimir
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}
                 </div>
               ) : <div className="text-center text-gray-400 mt-20 font-bold text-xl">👈 Selecciona una caja para configurar</div>}
            </div>
          </>
        )}
        
        {activeTab === 'payments' && <PaymentMethodsConfig />}
      </main>

      {/* WIZARD DE CREACIÓN MODAL */}
      {showWizard && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl shadow-2xl w-full max-w-3xl overflow-hidden animate-in zoom-in-95">
                <div className="p-6 border-b border-gray-200 flex justify-between items-center bg-gray-50">
                    <h2 className="text-2xl font-black text-gray-800">Crear Nuevo Punto de Venta</h2>
                    <button onClick={() => setShowWizard(false)} className="text-gray-400 hover:text-gray-800 text-2xl font-black">&times;</button>
                </div>
                <div className="p-8 space-y-8 bg-white">
                    <div>
                        <label className="block text-sm font-black text-gray-700 uppercase tracking-widest mb-3">1. Dale un nombre a la caja</label>
                        <input type="text" autoFocus placeholder="Ej: Caja Planta Baja, Barra VIP..." value={wizardData.name} onChange={e => setWizardData({...wizardData, name: e.target.value})} className="w-full p-4 border border-gray-300 rounded-xl text-xl font-bold outline-none focus:border-[#714B67] bg-gray-50"/>
                    </div>
                    <div>
                        <label className="block text-sm font-black text-gray-700 uppercase tracking-widest mb-4">2. Selecciona el Perfil del Negocio</label>
                        <div className="grid grid-cols-2 gap-4">
                            {businessTypes.map(biz => (
                                <button key={biz.id} onClick={() => setWizardData({...wizardData, business_type: biz.id})} className={`p-4 border-2 rounded-2xl text-left transition-all ${wizardData.business_type === biz.id ? 'border-[#714B67] bg-purple-50 shadow-md scale-[1.02]' : 'border-gray-200 hover:border-gray-300'}`}>
                                    <div className="text-3xl mb-2">{biz.icon}</div>
                                    <h4 className="font-black text-gray-800">{biz.name}</h4>
                                    <p className="text-xs text-gray-500 mt-1 font-medium">{biz.description}</p>
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
                <div className="p-6 bg-gray-50 border-t border-gray-200 flex justify-end gap-4">
                    <button onClick={() => setShowWizard(false)} className="px-6 py-3 font-bold text-gray-600 hover:bg-gray-200 rounded-lg">Cancelar</button>
                    <button onClick={handleCreateWizard} className="px-8 py-3 font-black text-white bg-[#714B67] hover:bg-[#5C3D54] rounded-lg shadow-md transition-all">Construir Perfil</button>
                </div>
            </div>
        </div>
      )}
    </div>
  );
};
export default ConfigPage;