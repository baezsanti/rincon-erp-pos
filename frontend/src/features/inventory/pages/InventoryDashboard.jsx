// ==============================================================================
// ARCHIVO: src/features/inventory/pages/InventoryDashboard.jsx
// DESCRIPCIÓN: Dashboard principal de Inventario y ruteo interno de pestañas.
// ==============================================================================
import React, { useState } from 'react';
import { CategoryForm } from '../components/CategoryForm';
import { TaxForm } from '../components/TaxForm';
import { ProductTemplateForm } from '../components/ProductTemplateForm';
import { ProductVariantForm } from '../components/ProductVariantForm';
import { StockMovementForm } from '../components/StockMovementForm';
import { ProductList } from '../components/ProductList';
import { BundleForm } from '../components/BundleForm'; // 🌟 AQUÍ ESTÁ EL MÓDULO NUEVO
import { PriceListForm } from '../components/PriceListForm';
import { BulkImportForm } from '../components/BulkImportForm';
import { KardexView } from '../components/KardexView';

export const InventoryDashboard = () => {
  const [activeTab, setActiveTab] = useState('list'); 
  const [variantToEdit, setVariantToEdit] = useState(null);

  const handleEditFromList = (variant) => {
    setVariantToEdit(variant);
    setActiveTab('variants');
  };

  const tabs = [
    { id: 'list', label: 'Catálogo de Productos' },
    { id: 'stock', label: 'Mover Mercadería' }, 
    { id: 'kardex', label: 'Kardex (Auditoría)' }, // 🌟 NUEVO
    { id: 'import', label: 'Importación Masiva CSV' },
    { id: 'variants', label: 'Crear Variantes / Precios' },
    { id: 'templates', label: 'Crear Producto Base' },
    { id: 'bundles', label: 'Combos y Recetas' }, // 🌟 AQUÍ ESTÁ EL BOTÓN
    { id: 'pricelists', label: 'Listas de Precios' },
    { id: 'categories', label: 'Categorías' },
    { id: 'taxes', label: 'Impuestos' },
    { id: 'prices', label: 'Listas de Precios' },

  ];

  const renderContent = () => {
    // 🌟 AQUÍ ESTÁ EL RUTEO CORRECTO
    switch (activeTab) {
      case 'list': return <ProductList onEditVariant={handleEditFromList} />; 
      case 'stock': return <StockMovementForm />; 
      case 'kardex': return <KardexView />; // 🌟 NUEVO
      case 'import': return <BulkImportForm />; // 🌟 NUEVO
      case 'variants': return <ProductVariantForm externalEditVariant={variantToEdit} clearExternalEdit={() => setVariantToEdit(null)} />;
      case 'templates': return <ProductTemplateForm />;
      case 'bundles': return <BundleForm />; // 🌟 AQUÍ APUNTA AL COMPONENTE NUEVO
      case 'categories': return <CategoryForm />;
      case 'taxes': return <TaxForm />;
      case 'pricelists': return <PriceListForm />;
      default: return <ProductList onEditVariant={handleEditFromList} />;
    }
  };

  return (
    <div className="flex h-[calc(100vh-48px)] bg-gray-100 font-sans mt-12 animate-in fade-in z-[50] absolute inset-0">
      
      {/* MENÚ LATERAL */}
      <div className="w-full md:w-56 lg:w-72 flex-shrink-0 bg-white border-r border-gray-200 shadow-sm flex flex-col z-10">
        <div className="p-6 border-b border-gray-100 bg-gray-50">
          <h1 className="text-2xl font-black text-gray-800 tracking-tight">Inventario</h1>
          <p className="text-xs font-bold text-gray-500 mt-1 uppercase tracking-wider">Gestión de Catálogo</p>
        </div>
        
        <div className="flex-1 p-4 flex flex-col gap-2 overflow-y-auto">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`w-full text-left px-5 py-4 rounded-2xl font-bold transition-all duration-200 ${
                activeTab === tab.id 
                  ? 'bg-[#714B67] text-white shadow-lg scale-[1.02]' 
                  : 'text-gray-600 hover:bg-gray-100 border border-transparent hover:border-gray-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="p-4 border-t border-gray-100">
           <button 
             onClick={() => window.location.href = '/'} 
             className="w-full py-3 bg-gray-200 hover:bg-gray-300 text-gray-700 font-bold rounded-xl transition-colors"
           >
             ← Volver al Sistema
           </button>
        </div>
      </div>

      {/* ÁREA DE TRABAJO */}
      <div className="flex-1 p-8 overflow-hidden bg-gray-100 flex justify-center items-start">
        <div className="w-full max-w-6xl h-full animate-in slide-in-from-bottom-4 duration-300">
          {renderContent()}
        </div>
      </div>

    </div>
  );
};