// ==============================================================================
// ARCHIVO: src/features/inventory/components/BulkImportForm.jsx
// DESCRIPCIÓN: Importación masiva inteligente de productos vía CSV.
// ==============================================================================
import React, { useState } from 'react';
import { useInventoryLogic } from '../hooks/useInventoryLogic';

export const BulkImportForm = () => {
  const { bulkImportProducts, isLoading } = useInventoryLogic();
  const [previewData, setPreviewData] = useState([]);
  const [results, setResults] = useState(null);

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    // 🛡️ BLINDAJE 1: Prevenir que suban archivos Excel (.xlsx) o binarios
    if (file.type.includes('spreadsheetml') || file.name.endsWith('.xlsx')) {
      alert("⚠️ Has subido un archivo de Excel (.xlsx). Por favor, ábrelo en Excel y usa 'Guardar como...' seleccionando el formato 'CSV UTF-8 (delimitado por comas)'.");
      e.target.value = null; // Limpiar el input
      return;
    }

    const reader = new FileReader();
    reader.onload = (evt) => {
      const text = evt.target.result;
      
      // 🛡️ BLINDAJE 2: Detección profunda de archivo binario
      if (text.indexOf('\u0000') !== -1) {
          alert("⚠️ El archivo parece estar corrupto o es un Excel renombrado a la fuerza. Ábrelo en Excel y guárdalo correctamente como CSV.");
          e.target.value = null;
          return;
      }

      const lines = text.split('\n').map(l => l.trim()).filter(l => l);
      if (lines.length < 2) {
          alert("El archivo está vacío o no tiene la fila de títulos.");
          return;
      }
      
      // 🌟 MAGIA: Leer la cabecera (primera línea) y buscar palabras clave
      const headers = lines[0].toLowerCase().split(/[,;]/).map(h => h.trim().replace(/^"|"$/g, ''));
      
      // 🧠 Mapa inteligente de columnas
      const colMap = {
        name: headers.findIndex(h => h.includes('nombre') || h.includes('producto') || h.includes('articulo') || h.includes('descripción')),
        barcode: headers.findIndex(h => h.includes('codigo') || h.includes('barras') || h.includes('barcode') || h.includes('ean')),
        sku: headers.findIndex(h => h.includes('sku') || h.includes('ref')),
        price: headers.findIndex(h => h.includes('precio') || h.includes('venta')),
        cost: headers.findIndex(h => h.includes('costo') || h.includes('compra')),
        stock: headers.findIndex(h => h.includes('stock') || h.includes('cantidad') || h.includes('cant')),
      };

      // 🛡️ BLINDAJE 3: Limpieza de números y conversión de comas
      const parseSafeNumber = (val) => {
          if (!val) return 0;
          let cleanVal = val.toString().replace(/^"|"$/g, '').trim(); 
          cleanVal = cleanVal.replace(/[^0-9.,-]/g, ''); 
          if (cleanVal.includes(',') && !cleanVal.includes('.')) {
              cleanVal = cleanVal.replace(',', '.'); 
          }
          const num = parseFloat(cleanVal);
          return isNaN(num) ? 0 : num;
      };

      const parsed = lines.slice(1).map(line => {
        const cols = line.split(/[,;]/).map(c => c.trim().replace(/^"|"$/g, ''));
        
        return {
          name: colMap.name !== -1 && cols[colMap.name] ? cols[colMap.name] : 'Desconocido',
          barcode: colMap.barcode !== -1 && cols[colMap.barcode] ? cols[colMap.barcode] : '',
          sku: colMap.sku !== -1 && cols[colMap.sku] ? cols[colMap.sku] : '',
          price: colMap.price !== -1 ? parseSafeNumber(cols[colMap.price]) : 0,
          cost: colMap.cost !== -1 ? parseSafeNumber(cols[colMap.cost]) : 0,
          stock: colMap.stock !== -1 ? parseSafeNumber(cols[colMap.stock]) : 0,
        };
      });
      
      setPreviewData(parsed);
    };
    
    // Leemos el archivo asegurando que entienda los acentos (UTF-8)
    reader.readAsText(file, 'UTF-8');
  };

  const handleImport = async () => {
    if (previewData.length === 0) return;
    const res = await bulkImportProducts({ items: previewData });
    if (res.success) {
      setResults(res.data);
      setPreviewData([]);
    } else {
      alert("Error al importar: " + res.error);
    }
  };

  return (
    <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-200">
      <h2 className="text-2xl font-black text-gray-800 mb-2">Importación Masiva Inteligente (CSV)</h2>
      <p className="text-sm text-gray-500 mb-6">
        Carga miles de productos al instante. El sistema detectará automáticamente las columnas. Asegúrate de incluir encabezados como: <b>Nombre, Código, SKU, Precio, Costo y Stock</b>.
      </p>

      {!results && (
        <div className="border-2 border-dashed border-gray-300 rounded-xl p-8 text-center bg-gray-50 hover:bg-gray-100 transition-colors relative">
          <input type="file" accept=".csv" onChange={handleFileUpload} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />
          <span className="text-4xl">📄</span>
          <p className="font-bold text-gray-700 mt-2">Haz clic o arrastra tu archivo CSV UTF-8 aquí</p>
        </div>
      )}

      {previewData.length > 0 && (
        <div className="mt-8 animate-in fade-in">
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-bold text-gray-800">Vista Previa ({previewData.length} productos detectados)</h3>
            <button onClick={handleImport} disabled={isLoading} className="bg-emerald-600 text-white px-6 py-2 rounded-lg font-black hover:bg-emerald-700 disabled:opacity-50 transition-colors shadow-sm">
              {isLoading ? 'Importando...' : 'Confirmar e Importar'}
            </button>
          </div>
          <div className="overflow-x-auto border border-gray-200 rounded-lg max-h-64 shadow-inner">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-100 font-bold text-gray-600 sticky top-0 shadow-sm">
                <tr>
                  <th className="p-3">Nombre</th>
                  <th className="p-3">Código</th>
                  <th className="p-3 text-right">Costo</th>
                  <th className="p-3 text-right">Precio Venta</th>
                  <th className="p-3 text-right">Stock</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 bg-white">
                {previewData.slice(0, 10).map((row, i) => (
                  <tr key={i} className="hover:bg-gray-50">
                    <td className="p-3 font-semibold text-gray-800">{row.name}</td>
                    <td className="p-3 font-mono text-xs text-gray-500">{row.barcode || '-'}</td>
                    <td className="p-3 text-right text-gray-600">{row.cost.toLocaleString('es-PY')} Gs</td>
                    <td className="p-3 text-right text-emerald-600 font-bold">{row.price.toLocaleString('es-PY')} Gs</td>
                    <td className="p-3 text-right font-black text-gray-700">{row.stock}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {previewData.length > 10 && <p className="text-center p-3 text-xs font-bold text-gray-400 bg-gray-50 uppercase tracking-widest">Mostrando las primeras 10 filas de {previewData.length}...</p>}
          </div>
        </div>
      )}

      {results && (
        <div className="mt-6 p-6 bg-green-50 border border-green-200 rounded-xl animate-in zoom-in-95">
          <h3 className="text-xl font-black text-green-800 mb-2 flex items-center gap-2"><span>✅</span> Importación Finalizada</h3>
          <p className="text-green-700 font-bold">{results.success} productos procesados con éxito.</p>
          
          {results.errors?.length > 0 && (
            <div className="mt-4 p-4 bg-white border border-red-200 rounded-lg shadow-sm">
              <h4 className="font-black text-red-600 mb-2 uppercase text-xs tracking-wider">⚠️ Hubo errores en {results.errors.length} filas:</h4>
              <ul className="text-xs text-red-600 space-y-2 max-h-40 overflow-y-auto pr-2">
                {results.errors.map((err, i) => (
                  <li key={i} className="bg-red-50 p-2 rounded">
                    <span className="font-black">Fila {err.fila} ({err.producto}):</span> {err.error}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <button onClick={() => { setResults(null); setPreviewData([]); }} className="mt-6 px-6 py-3 bg-gray-800 hover:bg-gray-900 transition-colors text-white rounded-lg font-bold text-sm shadow-md">
            Cargar otro archivo
          </button>
        </div>
      )}
    </div>
  );
};