import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { refreshOfflineCache, syncPendingOperations } from '@/lib/sync';
import { useAuth } from './useAuth';

function subscribeOnline(callback: () => void) {
  window.addEventListener('online', callback);
  window.addEventListener('offline', callback);
  return () => {
    window.removeEventListener('online', callback);
    window.removeEventListener('offline', callback);
  };
}

export function useOnline() {
  return useSyncExternalStore(subscribeOnline, () => navigator.onLine);
}

/** Atualiza tudo o que depende do stock. */
export function useInvalidateStock() {
  const queryClient = useQueryClient();
  return useCallback(() => {
    for (const key of ['products', 'warehouses', 'inventory', 'movements', 'returns', 'dashboard', 'alerts']) {
      queryClient.invalidateQueries({ queryKey: [key] });
    }
  }, [queryClient]);
}

/** Mantém a fila offline e os dados em dia. Usar uma só vez, no layout. */
export function useSync() {
  const { user } = useAuth();
  const online = useOnline();
  const invalidate = useInvalidateStock();
  const userId = user?.id;

  useEffect(() => {
    if (!userId || !online) return;
    const run = async () => {
      try {
        if (await syncPendingOperations(userId) > 0) invalidate();
        await refreshOfflineCache();
      } catch (err) {
        console.error('Erro na sincronização:', err);
      }
    };
    run();
    // Cobre falhas do servidor em que o dispositivo nunca chegou a ficar offline
    const timer = setInterval(run, 60_000);
    return () => clearInterval(timer);
  }, [userId, online, invalidate]);

  // Alterações feitas por outras pessoas
  useEffect(() => {
    if (!userId) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onChange = () => {
      clearTimeout(timer);
      timer = setTimeout(invalidate, 300);
    };
    const channel = supabase
      .channel(`stock-${Date.now()}-${Math.random()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'inventory' }, onChange)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'movements' }, onChange)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'returns' }, onChange)
      .subscribe();
    return () => {
      clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, [userId, invalidate]);
}
