// ==============================================================================
// ARCHIVO: src/pages/DashboardPage.jsx
// DESCRIPCIÓN: App Switcher con Panel de Analíticas BI integrado (Recharts).
// ==============================================================================
import React, { useState, useEffect } from 'react';
import { FinancialAudit } from '../features/pos/components/FinancialAudit';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, PieChart, Pie, Cell, BarChart, Bar } from 'recharts';

export const DashboardPage = ({ role, onNavigate, onLogout }) => {
  const safeRole = role ? role.toLowerCase() : 'cajero';
  const token = localStorage.getItem('token');

  const [analytics, setAnalytics] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  
  // Controles de fecha
  const [dateRange, setDateRange] = useState('7d'); // '7d', '30d', 'this_month'
  const [startDate, setStartDate] = useState(() => { const d = new Date(); d.setDate(d.getDate() - 7); return d.toISOString().split('T')[0]; });
  const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);

  const fetchAnalytics = async () => {
    setIsLoading(true);
    try {
      const res = await fetch(`/api/v1/pos/analytics/dashboard?start_date=${startDate}&end_date=${endDate}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) setAnalytics(await res.json());
    } catch (error) { console.error("Error al cargar analíticas:", error); } 
    finally { setIsLoading(false); }
  };

  useEffect(() => {
    if (token && (safeRole === 'admin' || safeRole === 'administrador')) {
      fetchAnalytics();
    } else {
      setIsLoading(false);
    }
  }, [startDate, endDate]); // Se refresca automático al cambiar la fecha

  const handlePresetChange = (preset) => {
    setDateRange(preset);
    const end = new Date();
    const start = new Date();
    if (preset === '7d') start.setDate(end.getDate() - 7);
    if (preset === '30d') start.setDate(end.getDate() - 30);
    if (preset === 'this_month') start.setDate(1); // Primer día del mes
    setStartDate(start.toISOString().split('T')[0]);
    setEndDate(end.toISOString().split('T')[0]);
  };

  const allApps = [
    { id: 'pos', name: 'Punto de Venta', icon: '🛒', roles: ['admin', 'administrador', 'cashier', 'cajero'], color: 'bg-emerald-500 hover:bg-emerald-600' },
    { id: 'profit', name: 'Reporte Ganancias', icon: '💰', roles: ['admin', 'administrador'], color: 'bg-green-600 hover:bg-green-700' },
    { id: 'inventory', name: 'Inventario', icon: '📦', roles: ['admin', 'administrador'], color: 'bg-[#714B67] hover:bg-[#5C3D54]' },
    { id: 'purchases', name: 'Compras', icon: '🚚', roles: ['admin', 'administrador'], color: 'bg-teal-600 hover:bg-teal-700' },
    { id: 'history', name: 'Historial', icon: '📜', roles: ['admin', 'administrador', 'cashier', 'cajero'], color: 'bg-blue-500 hover:bg-blue-600' },
    { id: 'crm', name: 'Contactos', icon: '👥', roles: ['admin', 'administrador', 'cashier', 'cajero'], color: 'bg-purple-500 hover:bg-purple-600' },
    { id: 'config', name: 'Ajustes POS', icon: '⚙️', roles: ['admin', 'administrador'], color: 'bg-gray-700 hover:bg-gray-800' },
    { id: 'users', name: 'Empleados', icon: '🧑‍🍳', roles: ['admin', 'administrador'], color: 'bg-orange-500 hover:bg-orange-600' },
    { id: 'accounting', name: 'Contabilidad', icon: '📊', roles: ['admin', 'administrador'], color: 'bg-indigo-600 hover:bg-indigo-700' }
  ];

  const visibleApps = allApps.filter(app => app.roles.includes(safeRole));
  const COLORS = ['#714B67', '#10B981', '#F59E0B', '#3B82F6', '#6366F1'];

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col font-sans text-gray-800 animate-in fade-in duration-300">
      
      {/* TOP BAR */}
      <div className="flex justify-between items-center p-6 bg-white border-b border-gray-200 shadow-sm sticky top-0 z-50">
        <div className="flex items-center gap-3">
            <h1 className="text-xl font-black text-[#714B67] tracking-tight">RINCÓN ERP</h1>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right">
            <p className="text-sm font-bold text-gray-800">{localStorage.getItem('userName') || 'Usuario'}</p>
            <p className="text-xs font-bold text-gray-500 uppercase tracking-widest">{safeRole}</p>
          </div>
          <button onClick={onLogout} className="w-10 h-10 rounded-full bg-red-100 text-red-600 flex items-center justify-center font-bold hover:bg-red-200 transition-colors shadow-sm">⏏</button>
        </div>
      </div>

      {/* ============================================================================ */}
      {/* PANEL DE BUSINESS INTELLIGENCE */}
      {/* ============================================================================ */}
      {(safeRole === 'admin' || safeRole === 'administrador') && analytics && !isLoading && (
        <div className="p-4 md:p-8 max-w-7xl w-full mx-auto space-y-6 animate-in slide-in-from-top-4 duration-500">
          
          {/* CONTROLES DE FECHA */}
          <div className="flex flex-wrap justify-between items-center bg-white p-4 rounded-2xl border border-gray-200 shadow-sm">
             <h2 className="text-lg font-black text-gray-800">Dashboard Ejecutivo</h2>
             <div className="flex items-center gap-2">
                <button onClick={() => handlePresetChange('7d')} className={`px-4 py-2 text-xs font-bold rounded-lg ${dateRange === '7d' ? 'bg-[#714B67] text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>Últimos 7 días</button>
                <button onClick={() => handlePresetChange('30d')} className={`px-4 py-2 text-xs font-bold rounded-lg ${dateRange === '30d' ? 'bg-[#714B67] text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>30 días</button>
                <button onClick={() => handlePresetChange('this_month')} className={`px-4 py-2 text-xs font-bold rounded-lg ${dateRange === 'this_month' ? 'bg-[#714B67] text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>Este Mes</button>
             </div>
          </div>

          {/* TARJETAS KPI */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm flex items-center gap-5 relative overflow-hidden">
              <div className="absolute right-0 top-0 w-24 h-24 bg-green-50 rounded-bl-full z-0"></div>
              <div className="w-14 h-14 rounded-xl bg-green-100 text-green-600 flex items-center justify-center text-2xl shadow-inner z-10">💰</div>
              <div className="z-10">
                <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">Ingresos del Periodo</p>
                <h3 className="text-3xl font-black text-gray-900 mt-1">{(analytics.metrics?.total_revenue || 0).toLocaleString('es-PY')} Gs</h3>
              </div>
            </div>

            <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm flex items-center gap-5 relative overflow-hidden">
              <div className="absolute right-0 top-0 w-24 h-24 bg-blue-50 rounded-bl-full z-0"></div>
              <div className="w-14 h-14 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center text-2xl shadow-inner z-10">🧾</div>
              <div className="z-10">
                <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">Facturas Emitidas</p>
                <h3 className="text-3xl font-black text-gray-900 mt-1">{analytics.metrics?.total_orders || 0}</h3>
              </div>
            </div>

            <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm flex items-center gap-5 relative overflow-hidden">
              <div className="absolute right-0 top-0 w-24 h-24 bg-red-50 rounded-bl-full z-0"></div>
              <div className="w-14 h-14 rounded-xl bg-red-100 text-red-600 flex items-center justify-center text-2xl shadow-inner z-10">⚠️</div>
              <div className="z-10">
                <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">Alertas de Stock</p>
                <h3 className="text-3xl font-black text-gray-900 mt-1">{analytics.metrics?.critical_stock_count || 0} Items</h3>
              </div>
            </div>
          </div>

          {/* GRÁFICOS RECHARTS */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            
            {/* GRÁFICO 1: EVOLUCIÓN DE VENTAS */}
            <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm">
              <h4 className="font-black text-gray-800 text-sm uppercase tracking-wider mb-6">📈 Evolución de Ventas</h4>
              <div className="h-64 w-full">
                {analytics.sales_by_day?.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={analytics.sales_by_day}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB"/>
                      <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{fontSize: 12, fill: '#6B7280'}} />
                      <YAxis axisLine={false} tickLine={false} tick={{fontSize: 12, fill: '#6B7280'}} tickFormatter={(value) => `${value / 1000}k`} />
                      <RechartsTooltip cursor={{stroke: '#714B67', strokeWidth: 2}} formatter={(value) => [`${value.toLocaleString()} Gs`, 'Ingresos']} />
                      <Line type="monotone" dataKey="total" stroke="#714B67" strokeWidth={4} dot={{r: 4, fill: '#714B67', strokeWidth: 2, stroke: '#FFF'}} activeDot={{r: 6}} />
                    </LineChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-gray-400">Sin datos en este rango</div>
                )}
              </div>
            </div>

            {/* GRÁFICO 2: MÉTODOS DE PAGO */}
            <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm flex flex-col">
              <h4 className="font-black text-gray-800 text-sm uppercase tracking-wider mb-2">💳 Distribución de Cobros</h4>
              <div className="h-64 w-full flex-1">
                {analytics.payment_methods_data?.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={analytics.payment_methods_data} cx="50%" cy="50%" innerRadius={60} outerRadius={90} paddingAngle={5} dataKey="value" stroke="none" label={({name, percent}) => `${name} ${(percent * 100).toFixed(0)}%`}>
                        {analytics.payment_methods_data.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <RechartsTooltip formatter={(value) => [`${value.toLocaleString()} Gs`, 'Total']} />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-gray-400">Sin datos en este rango</div>
                )}
              </div>
            </div>

          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            
            {/* GRÁFICO 3: TOP CLIENTES */}
            <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm flex flex-col">
              <h4 className="font-black text-gray-800 text-sm uppercase tracking-wider mb-6">🏆 Top 5 Clientes Registrados</h4>
              <div className="h-64 w-full">
                {analytics.top_customers?.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics.top_customers} layout="vertical" margin={{top: 0, right: 30, left: 40, bottom: 0}}>
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#E5E7EB"/>
                      <XAxis type="number" hide />
                      <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} tick={{fontSize: 11, fill: '#4B5563', fontWeight: 'bold'}} />
                      <RechartsTooltip cursor={{fill: '#F3F4F6'}} formatter={(value) => [`${value.toLocaleString()} Gs`, 'Compras']} />
                      <Bar dataKey="total" fill="#10B981" radius={[0, 4, 4, 0]} barSize={20} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-gray-400 text-sm text-center">Fija clientes en tus ventas para ver estadísticas aquí.</div>
                )}
              </div>
            </div>

            {/* MONITOR DE ALERTA DE STOCK BAJO */}
            <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm flex flex-col">
              <h4 className="font-black text-gray-800 text-sm uppercase tracking-wider mb-4">🚨 Alertas Críticas de Inventario</h4>
              <div className="flex-1 divide-y divide-gray-100 overflow-y-auto max-h-[250px] pr-2">
                {analytics.low_stock_alerts?.length === 0 ? (
                  <div className="text-sm text-emerald-600 font-bold h-full flex flex-col items-center justify-center gap-2">
                    <span className="text-3xl">✅</span> Todo el inventario está sano.
                  </div>
                ) : (
                  analytics.low_stock_alerts?.map((item, index) => (
                    <div key={index} className="flex justify-between items-center py-3 first:pt-0 last:pb-0 group">
                      <div>
                        <p className="font-bold text-gray-800 text-sm">{item.name}</p>
                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">SKU: {item.sku}</p>
                      </div>
                      <div className="text-right">
                        <span className="px-3 py-1 rounded-md text-xs font-black bg-red-100 text-red-700 shadow-sm">
                          Stock: {item.current_stock}
                        </span>
                        <p className="text-[10px] text-gray-400 mt-1 font-medium">Alerta en: {item.min_alert}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

          </div>
        </div>
      )}

      {/* ============================================================================ */}
      {/* SECCIÓN 2: APP SWITCHER (EL LANZADOR DE MÓDULOS TRADICIONAL) */}
      {/* ============================================================================ */}
      <div className="flex-1 flex flex-col items-center p-8 justify-start bg-gray-50 border-t border-gray-200">
        <h4 className="font-black text-gray-400 text-xs uppercase tracking-widest mb-6 max-w-5xl w-full text-left mx-auto">
          Módulos del Sistema
        </h4>
        <div className="max-w-5xl w-full grid grid-cols-2 md:grid-cols-4 gap-6 mx-auto">
          {visibleApps.map(app => (
            <button
              key={app.id}
              onClick={() => onNavigate(app.id)}
              className="group flex flex-col items-center justify-center p-6 bg-white rounded-3xl shadow-sm border border-gray-200 hover:shadow-xl hover:border-gray-300 transition-all duration-300 hover:-translate-y-1"
            >
              <div className={`w-16 h-16 flex items-center justify-center rounded-2xl text-3xl text-white shadow-inner transition-colors ${app.color}`}>
                {app.icon}
              </div>
              <span className="mt-4 font-bold text-gray-700 group-hover:text-gray-900 transition-colors">
                {app.name}
              </span>
            </button>
          ))}
          
          {visibleApps.length === 0 && (
            <div className="col-span-full text-center p-8 bg-white rounded-2xl border border-red-200 shadow-sm">
              <span className="text-4xl mb-4 block">🔒</span>
              <h2 className="text-xl font-bold text-gray-800">Acceso Restringido</h2>
              <p className="text-gray-500 mt-1">Tu rol ({safeRole}) no tiene permisos asignados.</p>
            </div>
          )}
        </div>
      </div>
      
    </div>
  );
};

export default DashboardPage;