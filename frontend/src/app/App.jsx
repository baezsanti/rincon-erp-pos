// ==============================================================================
// ARCHIVO: src/app/App.jsx
// ==============================================================================
import { useState } from 'react';
import Login from '../features/auth/components/Login';
import PosPage from '../pages/PosPage';
import { InventoryDashboard } from '../features/inventory/pages/InventoryDashboard';
import { useQueueManager } from '../features/pos/hooks/useQueueManager';
import DashboardPage from '../pages/DashboardPage';
import ConfigPage from '../pages/ConfigPage';
import { AccountingDashboard } from '../pages/AccountingDashboard';
import ProfitReportPage from '../pages/ProfitReportPage';

import UsersPage from '../pages/UsersPage';
import ContactsPage from '../pages/ContactsPage'; 

import { SalesHistoryTable } from '../features/pos/components/SalesHistoryTable';
import PosDashboard from '../pages/PosDashboard';

import PurchasesPage from '../pages/PurchasesPage';

function App() {
  const [token, setToken] = useState(localStorage.getItem('token') || null);
  const userRole = localStorage.getItem('role') || 'cashier'; 
  const [currentPage, setCurrentPage] = useState('home');
  const [selectedConfigId, setSelectedConfigId] = useState(null);
  useQueueManager(token, 30);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('role');
    setToken(null);
    setCurrentPage('home');
  };

  if (!token) return <Login onLogin={setToken} />;

  if (currentPage === 'home') {
    return <DashboardPage role={userRole} onNavigate={setCurrentPage} onLogout={handleLogout} />;
  }

  if (currentPage === 'pos') {
    return (
      <PosDashboard
        token={token}
        onSelectPos={(configId) => {
          setSelectedConfigId(configId);
          setCurrentPage('pos_session');
        }}
        onClose={() => setCurrentPage('home')}
      />
    );
  }
  
  if (currentPage === 'pos_session') {
    return (
      <PosPage
        token={token}
        configId={selectedConfigId}
      />
    );
  }

  // Si la página es Configuración, ocupará toda la pantalla estilo Odoo
  if (currentPage === 'config') {
    return <ConfigPage token={token} onClose={() => setCurrentPage('home')} />;
  }

  // 🌟 NUEVO: Si la página es Empleados, ocupará toda la pantalla
  if (currentPage === 'users') {
    return <UsersPage token={token} onClose={() => setCurrentPage('home')} />;
  }

  if (currentPage === 'purchases') {
    return <PurchasesPage token={token} onClose={() => setCurrentPage('home')} />;
  }

  if (currentPage === 'crm') {
    return <ContactsPage token={token} onClose={() => setCurrentPage('home')} />;
  }

  if (currentPage === 'profit') {
    return <ProfitReportPage token={token} onClose={() => setCurrentPage('home')} />;
  }

  if (currentPage === 'accounting') {
    return (
      <AccountingDashboard 
        token={token} 
        onBack={() => setCurrentPage('home')} 
      />
    );
  }

  return (
    <div className="min-h-screen bg-soft-gray relative">
      <nav className="flex justify-between items-center p-4 bg-gray-900 text-white shadow-md relative z-[60]">
        <div className="flex gap-4 items-center">
          <button 
            onClick={() => setCurrentPage('home')}
            className="w-10 h-10 bg-gray-800 rounded-lg flex items-center justify-center text-xl hover:bg-gray-700 transition-colors"
            title="Aplicaciones"
          >
            🎛️
          </button>
          <h1 className="text-xl font-bold text-accent-emerald hidden md:block">🥖 Rincón ERP</h1>
        </div>
        
        <div className="flex items-center gap-4">
          <span className="text-xs font-bold uppercase tracking-widest text-gray-400 border-r border-gray-700 pr-4">
            {currentPage} ({userRole})
          </span>
          <button 
            onClick={handleLogout} 
            className="px-4 py-2 bg-red-500 hover:bg-red-600 rounded-lg font-bold transition-colors text-sm"
          >
            Salir
          </button>
        </div>
      </nav>

      <div className="w-full relative">
        {currentPage === 'inventory' && <InventoryDashboard />}
        {currentPage === 'purchases' && <PurchasesPage token={token} onClose={() => setCurrentPage('home')} />}
        {currentPage === 'profit' && <ProfitReportPage token={token} onClose={() => setCurrentPage('home')} />}
        {/* 🌟 RENDERIZAMOS LA TABLA AQUÍ */}
        {currentPage === 'history' && <SalesHistoryTable />}
      </div>
    </div>
  );
}

export default App;