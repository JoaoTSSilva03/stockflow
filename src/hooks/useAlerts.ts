import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import type { Alert } from '@/types';

export function useAlerts() {
  const { data: alerts = [], isLoading, error } = useQuery({
    queryKey: ['alerts'],
    queryFn: async (): Promise<Alert[]> => {
      const { data, error } = await supabase
        .from('alerts_view').select('*').order('severity', { ascending: false });
      if (error) throw error;
      return data as Alert[];
    },
    refetchInterval: 1000 * 60 * 5, // as validades mudam sem haver movimentos
  });
  return { alerts, isLoading, error };
}
