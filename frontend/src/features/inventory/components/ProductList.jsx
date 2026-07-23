// ==============================================================================
// ARCHIVO: src/features/inventory/components/ProductList.jsx
// DESCRIPCIÓN: Vista maestra (Kardex) de todos los productos y Generación de PDF.
// ==============================================================================
import React, { useState, useEffect } from 'react';
import { useInventoryLogic } from '../hooks/useInventoryLogic';

import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export const ProductList = ({ onEditVariant }) => {
  const { getProductVariants, isLoading } = useInventoryLogic();
  const [products, setProducts] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    const loadProducts = async () => {
      const data = await getProductVariants();
      setProducts(data);
    };
    loadProducts();
  }, [getProductVariants]);

  const filteredProducts = products.filter(p => {
    const search = searchTerm.toLowerCase();
    const nameMatch = p.template?.name?.toLowerCase().includes(search);
    const skuMatch = p.sku?.toLowerCase().includes(search);
    const barcodeMatch = p.barcode?.includes(search);
    return nameMatch || skuMatch || barcodeMatch;
  });

  // =========================================================================
  // 📊 REPORTE 1: PDF DE VALORACIÓN DE INVENTARIO (COSTOS)
  // =========================================================================
  const generateValuationPDF = () => {
    const doc = new jsPDF('p', 'pt', 'a4'); 

    doc.setFontSize(18);
    doc.setFont("helvetica", "bold");
    doc.text('Reporte de Valoración de Inventario', 40, 40);

    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text(`Fecha de emisión: ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString()}`, 40, 60);
    doc.text(`Empresa: El Rincón del Sabor`, 40, 75);

    let totalInventarioGeneral = 0;

    const tableData = filteredProducts.map((p, index) => {
      const stock = p.stock_quantity || 0;
      const costo = p.cost || 0;
      const valorTotalItem = stock * costo;
      totalInventarioGeneral += valorTotalItem;

      return [
        index + 1,
        `${p.template?.name || 'Sin Nombre'} ${p.is_pack ? `(Pack x${p.pack_size})` : ''}`,
        p.barcode || p.sku || '-',
        stock.toString(),
        costo.toLocaleString('es-PY'),
        valorTotalItem.toLocaleString('es-PY')
      ];
    });

    tableData.push(['', '', '', '', 'TOTAL CAPITAL INVERTIDO:', `${totalInventarioGeneral.toLocaleString('es-PY')} Gs`]);

    autoTable(doc, {
      startY: 95,
      head: [['#', 'Producto', 'Código / SKU', 'Stock', 'Costo Unit.', 'Valor Total']],
      body: tableData,
      theme: 'grid',
      headStyles: { fillColor: [113, 75, 103], textColor: [255, 255, 255], fontStyle: 'bold' }, 
      styles: { fontSize: 9, cellPadding: 4 },
      columnStyles: {
        0: { cellWidth: 30, halign: 'center' },
        3: { cellWidth: 50, halign: 'center', fontStyle: 'bold' },
        4: { cellWidth: 80, halign: 'right' },
        5: { cellWidth: 90, halign: 'right', fontStyle: 'bold', textColor: [0, 100, 0] } 
      },
      didParseCell: function (data) {
        if (data.row.index === tableData.length - 1) {
          data.cell.styles.fillColor = [240, 240, 240];
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.textColor = [113, 75, 103];
          if (data.column.index === 4) data.cell.styles.halign = 'right';
        }
      }
    });

    doc.save(`Valoracion_Inventario_${new Date().toISOString().split('T')[0]}.pdf`);
  };

  // =========================================================================
  // 🏷️ REPORTE 2: PDF DE LISTA DE PRECIOS PÚBLICA (FUENTE GRANDE)
  // =========================================================================
  const generatePriceListPDF = () => {
    const doc = new jsPDF('p', 'pt', 'a4'); 

    // Título Grande
    doc.setFontSize(22);
    doc.setFont("helvetica", "bold");
    doc.text('Lista de Precios al Público', 40, 50);

    // Subtítulo
    doc.setFontSize(12);
    doc.setFont("helvetica", "normal");
    doc.text(`Actualizado al: ${new Date().toLocaleDateString()}`, 40, 75);

    const tableData = filteredProducts.map((p, index) => {
      const finalPrice = (p.template?.base_price || 0) + (p.extra_price || 0);
      return [
        index + 1,
        `${p.template?.name || 'Sin Nombre'} ${p.is_pack ? `(Pack x${p.pack_size})` : ''}`,
        p.barcode || p.sku || '-',
        `${finalPrice.toLocaleString('es-PY')} Gs`
      ];
    });

    autoTable(doc, {
      startY: 95,
      head: [['#', 'Descripción del Producto', 'Código / Ref.', 'Precio de Venta']],
      body: tableData,
      theme: 'grid',
      // 🌟 FUENTE GRANDE Y LEGIBLE AQUÍ
      headStyles: { 
          fillColor: [113, 75, 103], 
          textColor: [255, 255, 255], 
          fontStyle: 'bold', 
          fontSize: 13, 
          halign: 'center' 
      }, 
      styles: { 
          fontSize: 12, // Letra tamaño 12 (muy cómoda para leer impresa o en celular)
          cellPadding: 8, // Filas más altas y espaciadas
          valign: 'middle'
      },
      columnStyles: {
        0: { cellWidth: 40, halign: 'center', fontStyle: 'bold', textColor: [150, 150, 150] }, // Num
        1: { cellWidth: 230, fontStyle: 'bold', textColor: [50, 50, 50] }, // Producto
        2: { cellWidth: 110, halign: 'center', fontSize: 10, textColor: [100, 100, 100] }, // Código
        3: { cellWidth: 130, halign: 'right', fontStyle: 'bold', fontSize: 14, textColor: [113, 75, 103] } // Precio Grande
      }
    });

    doc.save(`Lista_de_Precios_${new Date().toISOString().split('T')[0]}.pdf`);
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-200 flex flex-col h-full w-full animate-in fade-in">
      <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50 rounded-t-2xl flex-wrap gap-4">
        <div>
          <h2 className="text-xl font-black text-gray-800">Catálogo Maestro de Productos</h2>
          <p className="text-xs text-gray-500 font-bold mt-1 uppercase tracking-wider">
            Total en sistema: {products.length} variantes
          </p>
        </div>
        
        <div className="flex items-center gap-3">
          {/* Buscador */}
          <div className="flex items-center bg-white border border-gray-300 rounded-lg px-3 w-64 shadow-inner focus-within:border-[#714B67] transition-all">
            <span className="text-gray-400">🔍</span>
            <input 
              type="text" 
              placeholder="Buscar producto..." 
              className="p-2.5 outline-none w-full text-sm font-medium"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          {/* 🌟 NUEVO BOTÓN: LISTA DE PRECIOS */}
          <button 
            onClick={generatePriceListPDF}
            className="flex items-center gap-2 px-4 py-2.5 bg-[#714B67] hover:bg-[#5C3D54] text-white font-bold rounded-lg shadow-sm transition-colors text-sm"
            title="Descargar PDF con Precios de Venta (Letra Grande)"
          >
            <span>🏷️</span> Lista Precios
          </button>

          {/* BOTÓN: VALORACIÓN */}
          <button 
            onClick={generateValuationPDF}
            className="flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg shadow-sm transition-colors text-sm"
            title="Descargar reporte con el valor de costo del inventario"
          >
            <span>📥</span> Valoración PDF
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-x-auto overflow-y-auto p-0 max-w-full">
        {isLoading ? (
          <div className="flex justify-center items-center h-64 text-gray-400">
            <span className="animate-spin text-4xl">⏳</span>
          </div>
        ) : (
          <table className="w-full min-w-[800px] text-left text-sm">
            <thead className="bg-white text-gray-400 uppercase text-[10px] font-black tracking-widest sticky top-0 border-b border-gray-200 z-10">
              <tr>
                <th className="p-4 w-12 text-center">Ref</th>
                <th className="p-4">Producto</th>
                <th className="p-4">Código / SKU</th>
                <th className="p-4 text-right">Costo (Gs)</th>
                <th className="p-4 text-right">Precio Venta (Gs)</th>
                <th className="p-4 text-right">Stock Disponible</th>
                <th className="p-4 text-center">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan="7" className="p-12 text-center text-gray-400 font-medium">
                    No se encontraron productos. Crea uno nuevo en la pestaña "Variantes".
                  </td>
                </tr>
              ) : (
                filteredProducts.map((p) => {
                  const finalPrice = (p.template?.base_price || 0) + (p.extra_price || 0);
                  const isLowStock = p.stock_quantity <= (p.min_stock_alert || 0);

                  return (
                    <tr key={p.id} className="hover:bg-purple-50/30 transition-colors group">
                      <td className="p-4 text-center">
                        <div className="w-8 h-8 rounded bg-gray-100 border border-gray-200 flex items-center justify-center text-lg">📦</div>
                      </td>
                      <td className="p-4">
                        <div className="font-bold text-gray-900 text-base">
                          {p.template?.name || 'Sin Nombre'}
                          {p.is_pack && <span className="ml-2 bg-purple-100 text-purple-800 text-[10px] px-2 py-0.5 rounded-full uppercase">Pack x{p.pack_size}</span>}
                        </div>
                        <div className="text-[10px] text-gray-500 font-bold uppercase mt-0.5">
                          {p.category_name || 'General'}
                        </div>
                      </td>
                      <td className="p-4">
                        <div className="font-mono text-gray-800 font-bold">{p.barcode || 'Sin Código'}</div>
                        <div className="font-mono text-[10px] text-gray-400">{p.sku || 'Sin SKU'}</div>
                      </td>
                      <td className="p-4 text-right font-medium text-gray-600">
                        {p.cost?.toLocaleString('es-PY') || 0}
                      </td>
                      <td className="p-4 text-right font-black text-[#714B67]">
                        {finalPrice.toLocaleString('es-PY')}
                      </td>
                      <td className="p-4 text-right">
                        <span className={`px-3 py-1 rounded-full text-xs font-black ${
                          isLowStock ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'
                        }`}>
                          {p.stock_quantity || 0} Unid.
                        </span>
                      </td>
                      <td className="p-4 text-center">
                        <button 
                          onClick={() => onEditVariant && onEditVariant(p)}
                          className="text-gray-400 hover:text-blue-600 font-bold opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          ✏️ Editar
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};