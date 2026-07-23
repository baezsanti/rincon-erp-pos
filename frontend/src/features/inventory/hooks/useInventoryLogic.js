// ==============================================================================
// ARCHIVO: src/features/inventory/hooks/useInventoryLogic.js
// DESCRIPCIÓN: Conexión directa y estricta a FastAPI mediante el apiClient.
// ==============================================================================
import { useState, useCallback } from 'react';
import { apiFetch } from '../../../shared/api/apiClient'; 

export const useInventoryLogic = () => {
  const [isLoading, setIsLoading] = useState(false);

  // 🌟 RUTAS EXACTAS POST 
  const createCategory = async (data) => _post('/inventory/categories/', data);
  const createTax = async (data) => _post('/inventory/taxes/', data);
  const createProductTemplate = async (data) => _post('/inventory/products/simple/', data);
  const createProductVariant = async (data) => _post('/inventory/products/variants/', data);
  const createStockMove = async (data) => _post('/inventory/stock/', data);
  const createPriceList = async (data) => _post('/inventory/price-lists/', data);
  const addBundleLine = async (data) => _post('/inventory/bundles/', data);
  const getProductKardex = useCallback(async (productId) => _get(`/inventory/stock/history/${productId}`), []);
  const bulkImportProducts = async (data) => _post('/inventory/products/bulk-import', data);

  // 🌟 RUTAS EXACTAS PUT / DELETE
  const updateProductVariant = async (id, data) => _put(`/inventory/products/variants/${id}`, data);
  const removeBundleLine = async (bundleId) => _delete(`/inventory/bundles/${bundleId}`);
  const deletePriceList = async (id) => _delete(`/inventory/price-lists/${id}`);
  // 🌟 RUTAS EXACTAS GET
  const getCategories = useCallback(async () => _get('/inventory/categories/'), []);
  const getTaxes = useCallback(async () => _get('/inventory/taxes/'), []);
  const getProductTemplates = useCallback(async () => _get('/inventory/products/simple/'), []);
  const getProductVariants = useCallback(async () => _get('/inventory/products/sync'), []);
  const getSalesHistory = useCallback(async () => _get('/pos/sales'), []);
  const getBundleLines = useCallback(async (parentId) => _get(`/inventory/bundles/${parentId}`), []);
  const getPriceLists = useCallback(async () => _get('/inventory/price-lists/'), []);
  // 🛡️ MOTOR HTTP BLINDADO Y UNIFICADO
  const _post = async (endpoint, data) => {
    setIsLoading(true);
    try {
      const result = await apiFetch(endpoint, {
        method: 'POST',
        body: JSON.stringify(data)
      });
      return { success: true, data: result };
    } catch (error) {
      console.error(`❌ Falla REAL en POST ${endpoint}:`, error);
      return { success: false, error: error.message };
    } finally {
      setIsLoading(false);
    }
  };

  const _put = async (endpoint, data) => {
    setIsLoading(true);
    try {
      const result = await apiFetch(endpoint, {
        method: 'PUT',
        body: JSON.stringify(data)
      });
      return { success: true, data: result };
    } catch (error) {
      console.error(`❌ Falla REAL en PUT ${endpoint}:`, error);
      return { success: false, error: error.message };
    } finally {
      setIsLoading(false);
    }
  };

  // 🌟 NUEVO MOTOR DELETE
  const _delete = async (endpoint) => {
    setIsLoading(true);
    try {
      await apiFetch(endpoint, { method: 'DELETE' });
      return { success: true };
    } catch (error) {
      console.error(`❌ Falla REAL en DELETE ${endpoint}:`, error);
      return { success: false, error: error.message };
    } finally {
      setIsLoading(false);
    }
  };

  const _get = async (endpoint) => {
    try {
      return await apiFetch(endpoint);
    } catch (error) {
      console.error(`❌ Falla REAL en GET ${endpoint}:`, error);
      return [];
    }
  };

  return {
    createCategory, createTax, createProductTemplate, createProductVariant, createStockMove, createPriceList,deletePriceList,getPriceLists,
    updateProductVariant, getCategories, getTaxes, getProductTemplates, getProductVariants, getSalesHistory,
    addBundleLine, getBundleLines, removeBundleLine, getProductKardex, bulkImportProducts,
    isLoading
  };
};