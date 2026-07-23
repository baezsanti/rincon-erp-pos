import { useEffect, useRef } from 'react';
import { syncPendingSales } from '../../../shared/db/sync';

export const useQueueManager = (token, intervalSeconds = 30) => {
  // useRef evita que el motor dispare dos sincronizaciones al mismo tiempo si la red está lenta
  const isRunning = useRef(false);

  useEffect(() => {
    if (!token) return;

    const tick = async () => {
      if (isRunning.current) return;
      
      isRunning.current = true;
      try {
        await syncPendingSales(token);
      } finally {
        isRunning.current = false;
      }
    };

    // 1. Ejecutar una vez apenas cargue la app
    tick();

    // 2. Configurar el intervalo cíclico
    const intervalId = setInterval(tick, intervalSeconds * 1000);

    // 3. Forzar un disparo extra si detectamos que volvió el internet repentinamente
    const handleOnline = () => tick();
    window.addEventListener('online', handleOnline);

    return () => {
      clearInterval(intervalId);
      window.removeEventListener('online', handleOnline);
    };
  }, [token, intervalSeconds]);
};