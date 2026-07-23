// ==============================================================================
// ARCHIVO: src/pages/AccountingDashboard.jsx
// DESCRIPCIÓN: Módulo Financiero Interactivo (P&L, Balance, Asientos, Recharts)
// ==============================================================================
import React, { useState, useEffect, useCallback } from 'react';
import { apiFetch } from '../shared/api/apiClient';
import { PieChart, Pie, Cell, Tooltip as RechartsTooltip, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid } from 'recharts';

export const AccountingDashboard = ({ token, onBack }) => {
  const [activeTab, setActiveTab] = useState('summary'); // summary | journal | pnl | balance | expenses | accounts
  const [isLoading, setIsLoading] = useState(true);
  const [isSettingUp, setIsSettingUp] = useState(false);

  // Estados de datos
  const [summary, setSummary] = useState(null);
  const [moves, setMoves] = useState([]);
  const [balance, setBalance] = useState(null);
  const [pnl, setPnl] = useState(null);
  const [accounts, setAccounts] = useState([]);
  const [expenses, setExpenses] = useState([]);

  // Estado para Drill-down de Asientos
  const [selectedMoveId, setSelectedMoveId] = useState(null);
  const [moveDetail, setMoveDetail] = useState(null);

  // Formulario de Gastos
  const [expenseForm, setExpenseForm] = useState({ category: 'Servicios Básicos (Agua, Luz, Teléfono)', amount: '', description: '', date: new Date().toISOString().split('T')[0] });
  const [isSubmittingExpense, setIsSubmittingExpense] = useState(false);

  const COLORS = ['#714B67', '#10B981', '#F59E0B', '#3B82F6', '#EF4444', '#8B5CF6'];

  const loadAllData = useCallback(async () => {
    setIsLoading(true);
    try {
      const accData = await apiFetch('/accounting/accounts');
      setAccounts(accData || []);
      if (accData && accData.length > 0) {
          const [sumData, movesData, balData, pnlData, expData] = await Promise.all([
              apiFetch('/accounting/dashboard-summary').catch(()=>null),
              apiFetch('/accounting/moves').catch(()=>[]),
              apiFetch('/accounting/reports/balance-general').catch(()=>null),
              apiFetch('/accounting/reports/estado-resultados').catch(()=>null),
              apiFetch('/accounting/expenses').catch(()=>[])
          ]);
          setSummary(sumData); setMoves(movesData || []); setBalance(balData); setPnl(pnlData); setExpenses(expData || []);
      }
    } catch (e) { console.error(e); }
    finally { setIsLoading(false); }
  }, []);

  useEffect(() => { loadAllData(); }, [loadAllData]);

  const handleSetupAccounting = async () => {
    setIsSettingUp(true);
    try {
      await apiFetch('/accounting/setup', { method: 'POST' });
      await loadAllData();
      setActiveTab('summary');
    } catch (error) { alert("Error al configurar la contabilidad."); } 
    finally { setIsSettingUp(false); }
  };

  const handleExpenseSubmit = async (e) => {
      e.preventDefault();
      if(!expenseForm.amount || parseFloat(expenseForm.amount) <= 0) return alert("Monto inválido");
      setIsSubmittingExpense(true);
      try {
          await apiFetch('/accounting/expenses', {
              method: 'POST',
              body: JSON.stringify({ ...expenseForm, amount: parseFloat(expenseForm.amount), date: new Date(expenseForm.date).toISOString() })
          });
          alert("✅ Gasto registrado");
          setExpenseForm({ ...expenseForm, amount: '', description: '' }); 
          loadAllData(); 
      } catch (e) { alert(`❌ Error: ${e.message}`); } 
      finally { setIsSubmittingExpense(false); }
  };

  const viewMoveDetail = async (id) => {
      setSelectedMoveId(id);
      setMoveDetail(null);
      try {
          const detail = await apiFetch(`/accounting/moves/${id}`);
          setMoveDetail(detail);
      } catch(e) { alert("Error cargando detalle"); setSelectedMoveId(null); }
  };

  // 🌟 FIX TIER 2: Exportación a Excel (CSV Nativo)
  const handleExportCSV = () => {
      if (!pnl) return;
      let csvContent = "data:text/csv;charset=utf-8,%EF%BB%BF"; // BOM para acentos
      csvContent += "SECCION,CODIGO,CUENTA,BALANCE (Gs)\n";
      
      pnl.Ingresos.forEach(cta => { csvContent += `INGRESOS,${cta.code},${cta.name},${cta.balance}\n`; });
      pnl.Costos.forEach(cta => { csvContent += `COSTOS,${cta.code},${cta.name},-${cta.balance}\n`; });
      
      csvContent += `\nGASTOS OPERATIVOS FIJOS,,,-${pnl.GastosOperativos}\n`;
      csvContent += `\nUTILIDAD NETA DEL EJERCICIO,,,${pnl.totales.utilidad_neta}\n`;

      const encodedUri = encodeURI(csvContent);
      const link = document.createElement("a");
      link.setAttribute("href", encodedUri);
      link.setAttribute("download", `Estado_Resultados_${new Date().toISOString().split('T')[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
  };

  // VISTA 1: ONBOARDING
  if (!isLoading && accounts.length === 0) {
    return (
      <div className="min-h-screen bg-[#F3F4F6] flex flex-col items-center justify-center font-sans animate-in fade-in duration-300 p-6">
        <button onClick={onBack} className="absolute top-6 left-6 text-gray-500 hover:text-gray-800 font-bold transition-colors">← Volver al Dashboard</button>
        <div className="bg-white p-10 rounded-3xl shadow-2xl max-w-lg text-center border border-gray-200">
          <div className="w-24 h-24 bg-indigo-50 text-indigo-600 rounded-full flex items-center justify-center mx-auto mb-6 text-5xl shadow-inner">📈</div>
          <h2 className="text-3xl font-black text-gray-800 mb-3">Motor Financiero</h2>
          <p className="text-gray-500 mb-8 text-sm leading-relaxed">
            Tu empresa requiere un <b>Plan de Cuentas Automático</b>. El sistema creará las cuentas de IVA, Caja, Bancos, Ingresos y Costos bajo normativas estándar.
          </p>
          <button onClick={handleSetupAccounting} disabled={isSettingUp} className="w-full py-4 bg-[#714B67] hover:bg-[#5C3D54] text-white font-black rounded-xl shadow-lg transition-all disabled:opacity-70 text-lg">
            {isSettingUp ? '⚙️ Instalando Módulo...' : 'Inicializar Contabilidad'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col font-sans text-gray-800 animate-in fade-in duration-300">
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between shadow-sm sticky top-0 z-20">
        <div className="flex items-center gap-6">
          <button onClick={onBack} className="text-gray-500 hover:text-gray-800 font-bold transition-colors">← Volver al Menú</button>
          <div className="flex items-center gap-2">
            <span className="text-2xl">📊</span>
            <h1 className="text-xl font-black text-gray-800">Contabilidad Corporativa</h1>
          </div>
        </div>
      </header>

      <div className="bg-white px-6 border-b border-gray-200 overflow-x-auto">
        <div className="flex gap-6 min-w-max">
          {[
            { id: 'summary', label: 'Resumen Financiero' },
            { id: 'pnl', label: 'Estado de Resultados (P&L)' },
            { id: 'balance', label: 'Balance General' },
            { id: 'journal', label: 'Libro Diario (Asientos)' },
            { id: 'expenses', label: 'Cargar Gastos' },
            { id: 'accounts', label: 'Plan de Cuentas' },
          ].map(t => (
             <button key={t.id} onClick={() => setActiveTab(t.id)} className={`py-4 font-black text-sm border-b-4 transition-colors whitespace-nowrap ${activeTab === t.id ? 'border-[#714B67] text-[#714B67]' : 'border-transparent text-gray-400 hover:text-gray-700'}`}>
               {t.label}
             </button>
          ))}
        </div>
      </div>

      <main className="flex-1 p-6 lg:p-8 overflow-auto">
        {isLoading ? (
          <div className="h-full flex flex-col items-center justify-center text-gray-400 animate-pulse"><span className="text-4xl mb-4">🧮</span><p className="font-bold">Calculando libros mayores...</p></div>
        ) : (
          <div className="max-w-6xl mx-auto h-full">
            
            {/* VISTA: RESUMEN (DASHBOARD CONTABLE) */}
            {activeTab === 'summary' && summary && (
              <div className="space-y-6 animate-in slide-in-from-bottom-4">
                 <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-200">
                        <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Ingresos Totales</p>
                        <h3 className="text-3xl font-black text-green-600 mt-2">{summary.global_metrics.total_income.toLocaleString('es-PY')} Gs</h3>
                    </div>
                    <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-200">
                        <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Costo de Mercadería</p>
                        <h3 className="text-3xl font-black text-red-500 mt-2">-{summary.global_metrics.total_costs.toLocaleString('es-PY')} Gs</h3>
                    </div>
                    <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-200 bg-gradient-to-br from-gray-900 to-gray-800 text-white">
                        <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Utilidad Bruta</p>
                        <h3 className="text-3xl font-black mt-2">{summary.global_metrics.net_profit.toLocaleString('es-PY')} Gs</h3>
                    </div>
                 </div>

                 <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-200 flex flex-col">
                        <h4 className="font-black text-gray-800 mb-4">Distribución de Gastos Operativos (Este Mes)</h4>
                        <div className="h-64 flex-1">
                          {summary.expenses_by_category.length > 0 ? (
                            <ResponsiveContainer width="100%" height="100%">
                              <PieChart>
                                <Pie data={summary.expenses_by_category} cx="50%" cy="50%" innerRadius={60} outerRadius={90} paddingAngle={5} dataKey="value" stroke="none" label={({name, percent}) => `${name.substring(0,15)}... ${(percent*100).toFixed(0)}%`}>
                                  {summary.expenses_by_category.map((e, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                                </Pie>
                                <RechartsTooltip formatter={(value) => [`${value.toLocaleString()} Gs`, 'Gasto']} />
                              </PieChart>
                            </ResponsiveContainer>
                          ) : <div className="h-full flex items-center justify-center text-gray-400 text-sm">No hay gastos este mes.</div>}
                        </div>
                    </div>
                 </div>
              </div>
            )}

            {/* VISTA: ESTADO DE RESULTADOS (P&L) */}
            {activeTab === 'pnl' && pnl && (
              <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-200 animate-in fade-in">
                  <div className="flex justify-between items-center mb-8 border-b pb-4">
                      <h2 className="text-2xl font-black text-gray-800">Estado de Resultados (P&L)</h2>
                      <button onClick={handleExportCSV} className="px-4 py-2 bg-emerald-100 text-emerald-700 font-bold rounded-lg text-sm hover:bg-emerald-200 transition-colors shadow-sm">📥 Exportar Excel</button>
                  </div>
                  
                  <div className="space-y-6 text-sm">
                      {/* Ingresos */}
                      <div>
                          <h3 className="font-black text-lg text-green-700 bg-green-50 px-4 py-2 rounded-lg">INGRESOS OPERATIVOS</h3>
                          <div className="mt-2 space-y-2 px-4">
                              {pnl.Ingresos.map((cta, i) => (
                                  <div key={i} className="flex justify-between border-b border-gray-100 pb-2">
                                      <span className="text-gray-600">{cta.code} - {cta.name}</span>
                                      <span className="font-bold">{cta.balance.toLocaleString()} Gs</span>
                                  </div>
                              ))}
                          </div>
                          <div className="flex justify-between px-4 mt-2 font-black text-lg text-gray-800">
                              <span>Total Ingresos:</span><span>{pnl.totales.ingresos.toLocaleString()} Gs</span>
                          </div>
                      </div>

                      {/* Costos */}
                      <div>
                          <h3 className="font-black text-lg text-red-700 bg-red-50 px-4 py-2 rounded-lg">COSTO DE VENTAS</h3>
                          <div className="mt-2 space-y-2 px-4">
                              {pnl.Costos.map((cta, i) => (
                                  <div key={i} className="flex justify-between border-b border-gray-100 pb-2">
                                      <span className="text-gray-600">{cta.code} - {cta.name}</span>
                                      <span className="font-bold text-red-500">-{cta.balance.toLocaleString()} Gs</span>
                                  </div>
                              ))}
                          </div>
                          <div className="flex justify-between px-4 mt-2 font-black text-lg text-gray-800 border-t-2 border-gray-800 pt-2">
                              <span>UTILIDAD BRUTA:</span><span>{pnl.totales.utilidad_bruta.toLocaleString()} Gs</span>
                          </div>
                      </div>

                      {/* Gastos */}
                      <div>
                          <h3 className="font-black text-lg text-orange-700 bg-orange-50 px-4 py-2 rounded-lg">GASTOS OPERATIVOS (Fijos)</h3>
                          <div className="mt-2 px-4 flex justify-between">
                              <span className="text-gray-600">Total Gastos Reportados</span>
                              <span className="font-bold text-red-500">-{pnl.GastosOperativos.toLocaleString()} Gs</span>
                          </div>
                      </div>

                      {/* Utilidad Neta */}
                      <div className={`mt-8 p-6 rounded-xl flex justify-between items-center text-2xl font-black ${pnl.totales.utilidad_neta >= 0 ? 'bg-green-600 text-white' : 'bg-red-600 text-white'}`}>
                          <span>UTILIDAD NETA DEL EJERCICIO:</span>
                          <span>{pnl.totales.utilidad_neta.toLocaleString()} Gs</span>
                      </div>
                  </div>
              </div>
            )}

            {/* VISTA: BALANCE GENERAL */}
            {activeTab === 'balance' && balance && (
              <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-200 animate-in fade-in">
                  <h2 className="text-2xl font-black text-gray-800 mb-8 border-b pb-4">Balance General</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                      
                      {/* LADO IZQUIERDO: ACTIVOS */}
                      <div>
                          <h3 className="font-black text-xl text-blue-800 border-b-2 border-blue-800 pb-2 mb-4">ACTIVOS</h3>
                          <div className="space-y-2 text-sm">
                              {balance.Activos.map((cta, i) => (
                                  <div key={i} className="flex justify-between border-b border-gray-100 pb-2">
                                      <span className="text-gray-600">{cta.name}</span>
                                      <span className="font-bold">{cta.balance.toLocaleString()}</span>
                                  </div>
                              ))}
                          </div>
                          <div className="flex justify-between mt-4 font-black text-lg text-blue-900 bg-blue-50 p-3 rounded">
                              <span>TOTAL ACTIVOS:</span><span>{balance.totales.activo.toLocaleString()} Gs</span>
                          </div>
                      </div>

                      {/* LADO DERECHO: PASIVOS Y PATRIMONIO */}
                      <div>
                          <h3 className="font-black text-xl text-red-800 border-b-2 border-red-800 pb-2 mb-4">PASIVOS</h3>
                          <div className="space-y-2 text-sm mb-8">
                              {balance.Pasivos.length===0 && <p className="text-gray-400">Sin pasivos registrados</p>}
                              {balance.Pasivos.map((cta, i) => (
                                  <div key={i} className="flex justify-between border-b border-gray-100 pb-2">
                                      <span className="text-gray-600">{cta.name}</span>
                                      <span className="font-bold">{cta.balance.toLocaleString()}</span>
                                  </div>
                              ))}
                              <div className="flex justify-between mt-2 font-black text-red-900">
                                  <span>TOTAL PASIVOS:</span><span>{balance.totales.pasivo.toLocaleString()} Gs</span>
                              </div>
                          </div>

                          <h3 className="font-black text-xl text-purple-800 border-b-2 border-purple-800 pb-2 mb-4">PATRIMONIO NETO</h3>
                          <div className="space-y-2 text-sm">
                              {balance.Patrimonio.map((cta, i) => (
                                  <div key={i} className="flex justify-between border-b border-gray-100 pb-2">
                                      <span className="text-gray-600">{cta.name}</span>
                                      <span className="font-bold">{cta.balance.toLocaleString()}</span>
                                  </div>
                              ))}
                          </div>
                          <div className="flex justify-between mt-4 font-black text-lg text-purple-900 bg-purple-50 p-3 rounded">
                              <span>TOTAL PASIVO + PATRIMONIO:</span><span>{(balance.totales.pasivo + balance.totales.patrimonio).toLocaleString()} Gs</span>
                          </div>
                      </div>
                  </div>
              </div>
            )}

            {/* VISTA: LIBRO DIARIO CON DRILL DOWN */}
            {activeTab === 'journal' && (
              <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden animate-in fade-in h-[70vh] flex">
                  
                  {/* TABLA MAESTRA */}
                  <div className={`overflow-y-auto transition-all ${selectedMoveId ? 'w-1/2 border-r border-gray-200' : 'w-full'}`}>
                      <table className="w-full text-left text-sm">
                        <thead className="bg-gray-50 border-b border-gray-200 text-gray-500 uppercase text-[10px] font-black tracking-wider sticky top-0">
                          <tr>
                            <th className="p-4">Fecha</th>
                            <th className="p-4">Número de Asiento</th>
                            <th className="p-4 text-right">Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {moves.map(move => (
                            <tr key={move.id} onClick={() => viewMoveDetail(move.id)} className={`cursor-pointer transition-colors ${selectedMoveId === move.id ? 'bg-[#714B67] text-white' : 'hover:bg-gray-50 text-gray-700'}`}>
                              <td className="p-4 font-medium">{move.date}</td>
                              <td className="p-4">
                                <div className="font-bold">{move.name}</div>
                                <div className={`text-[10px] ${selectedMoveId===move.id ? 'text-purple-200' : 'text-gray-400'}`}>{move.journal} | {move.ref || '-'}</div>
                              </td>
                              <td className="p-4 text-right font-black">{move.total.toLocaleString()}</td>
                            </tr>
                          ))}
                          {moves.length === 0 && <tr><td colSpan="3" className="p-12 text-center text-gray-400 font-bold">No hay asientos contables.</td></tr>}
                        </tbody>
                      </table>
                  </div>

                  {/* PANEL DETALLE (DRILL-DOWN) */}
                  {selectedMoveId && (
                      <div className="w-1/2 bg-gray-50 overflow-y-auto p-6 animate-in slide-in-from-right-4">
                          <div className="flex justify-between items-center mb-6">
                              <h3 className="text-xl font-black text-gray-800">Detalle del Asiento</h3>
                              <button onClick={() => setSelectedMoveId(null)} className="text-gray-400 hover:text-red-500 font-black text-xl">&times;</button>
                          </div>
                          
                          {moveDetail ? (
                              <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                                  <div className="p-4 bg-gray-800 text-white flex justify-between items-center">
                                      <div className="font-bold">{moveDetail.name}</div>
                                      <div className="text-xs bg-gray-700 px-2 py-1 rounded uppercase tracking-widest">{moveDetail.state}</div>
                                  </div>
                                  <table className="w-full text-left text-xs font-mono">
                                      <thead className="bg-gray-100 text-gray-500 font-bold border-b border-gray-200">
                                          <tr><th className="p-3">Cuenta</th><th className="p-3">Concepto</th><th className="p-3 text-right">Debe</th><th className="p-3 text-right">Haber</th></tr>
                                      </thead>
                                      <tbody className="divide-y divide-gray-100">
                                          {moveDetail.lines.map((l, i) => (
                                              <tr key={i} className="hover:bg-yellow-50">
                                                  <td className="p-3 font-bold text-blue-600">{l.account_code}</td>
                                                  <td className="p-3 text-gray-600 truncate max-w-[120px]" title={l.name}>{l.name}</td>
                                                  <td className="p-3 text-right font-bold">{l.debit > 0 ? l.debit.toLocaleString() : '-'}</td>
                                                  <td className="p-3 text-right font-bold">{l.credit > 0 ? l.credit.toLocaleString() : '-'}</td>
                                              </tr>
                                          ))}
                                      </tbody>
                                  </table>
                              </div>
                          ) : (
                              <div className="h-full flex items-center justify-center text-gray-400 animate-pulse">Cargando líneas...</div>
                          )}
                      </div>
                  )}
              </div>
            )}

            {/* VISTA: GASTOS OPERATIVOS */}
            {activeTab === 'expenses' && (
               <div className="flex flex-col md:flex-row h-[70vh] bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden animate-in fade-in">
                  <div className="w-full md:w-1/3 bg-gray-50 border-r border-gray-200 p-6 overflow-y-auto">
                      <h3 className="font-black text-gray-800 text-lg mb-6 border-b border-gray-200 pb-2">Registrar Gasto</h3>
                      <form onSubmit={handleExpenseSubmit} className="space-y-4">
                          <div>
                              <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Categoría del Gasto</label>
                              <select value={expenseForm.category} onChange={(e) => setExpenseForm({...expenseForm, category: e.target.value})} className="w-full p-3 border border-gray-300 rounded focus:border-[#714B67] outline-none bg-white font-semibold">
                                  <option value="Servicios Básicos (Agua, Luz, Teléfono)">Servicios Básicos (Agua, Luz, Teléfono)</option>
                                  <option value="Salarios y Jornales">Salarios y Jornales</option>
                                  <option value="Alquiler de Local">Alquiler de Local</option>
                                  <option value="Mantenimiento y Limpieza">Mantenimiento y Limpieza</option>
                                  <option value="Marketing y Publicidad">Marketing y Publicidad</option>
                                  <option value="Otros Gastos Operativos">Otros Gastos Operativos</option>
                              </select>
                          </div>
                          <div>
                              <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Monto (Gs) *</label>
                              <input required type="number" min="1" value={expenseForm.amount} onChange={(e) => setExpenseForm({...expenseForm, amount: e.target.value})} className="w-full p-4 border border-gray-300 rounded focus:border-[#714B67] outline-none text-right font-black text-2xl text-[#714B67]" placeholder="0" />
                          </div>
                          <div>
                              <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Fecha</label>
                              <input required type="date" value={expenseForm.date} onChange={(e) => setExpenseForm({...expenseForm, date: e.target.value})} className="w-full p-3 border border-gray-300 rounded focus:border-[#714B67] outline-none" />
                          </div>
                          <div>
                              <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Descripción / Nota</label>
                              <textarea value={expenseForm.description} onChange={(e) => setExpenseForm({...expenseForm, description: e.target.value})} className="w-full p-3 border border-gray-300 rounded focus:border-[#714B67] outline-none resize-none h-20" placeholder="Ej: Pago factura ANDE mes de Julio..." />
                          </div>
                          <button type="submit" disabled={isSubmittingExpense} className="w-full py-4 bg-[#714B67] hover:bg-[#5C3D54] text-white font-black rounded-lg shadow-md transition-colors disabled:opacity-50 mt-2">
                              {isSubmittingExpense ? 'Guardando...' : 'Asentar Gasto'}
                          </button>
                      </form>
                  </div>
                  <div className="flex-1 overflow-y-auto">
                      <table className="w-full text-left text-sm">
                          <thead className="bg-white border-b border-gray-200 text-gray-500 uppercase text-xs font-black tracking-wider sticky top-0">
                              <tr>
                                  <th className="p-4">Fecha</th>
                                  <th className="p-4">Categoría</th>
                                  <th className="p-4">Descripción</th>
                                  <th className="p-4 text-right">Monto (Gs)</th>
                              </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-100">
                              {expenses.length === 0 ? (
                                  <tr><td colSpan="4" className="p-12 text-center text-gray-400 font-medium">No has registrado gastos operativos.</td></tr>
                              ) : (
                                  expenses.map(exp => (
                                      <tr key={exp.id} className="hover:bg-red-50 transition-colors group">
                                          <td className="p-4 text-gray-600 font-medium">{new Date(exp.date).toLocaleDateString('es-PY')}</td>
                                          <td className="p-4 font-bold text-gray-800">{exp.category}</td>
                                          <td className="p-4 text-gray-500 text-xs">{exp.description || '-'}</td>
                                          <td className="p-4 text-right font-black text-red-600">-{exp.amount.toLocaleString('es-PY')}</td>
                                      </tr>
                                  ))
                              )}
                          </tbody>
                      </table>
                  </div>
               </div>
            )}

            {/* VISTA: PLAN DE CUENTAS */}
            {activeTab === 'accounts' && (
              <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden h-[70vh] overflow-y-auto animate-in fade-in">
                <table className="w-full text-left text-sm">
                  <thead className="bg-gray-50 border-b border-gray-200 text-gray-500 uppercase text-xs font-black tracking-wider sticky top-0">
                    <tr><th className="p-4 w-32">Código</th><th className="p-4">Nombre de la Cuenta</th><th className="p-4">Naturaleza</th></tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {accounts.map(acc => (
                      <tr key={acc.id} className="hover:bg-gray-50 transition-colors">
                        <td className="p-4 font-mono font-bold text-[#714B67]">{acc.code}</td>
                        <td className="p-4 font-bold text-gray-800">{acc.name}</td>
                        <td className="p-4">
                          <span className={`px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider ${acc.type==='asset'?'bg-blue-100 text-blue-700':acc.type==='liability'?'bg-red-100 text-red-700':acc.type==='income'?'bg-green-100 text-green-700':'bg-orange-100 text-orange-700'}`}>
                            {acc.type}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

          </div>
        )}
      </main>
    </div>
  );
};

export default AccountingDashboard;