import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import type { Movement } from '@/types';

export const MOVEMENTS_LIMIT = 1000;

export function useMovements() {
  const { data: movements = [], isLoading, error } = useQuery({
    queryKey: ['movements'],
    queryFn: async (): Promise<Movement[]> => {
      const { data, error } = await supabase
        .from('movements')
        .select(`
          *,
          product:products (id, name, sku),
          warehouse:warehouses!movements_warehouse_id_fkey (id, name),
          user:profiles (id, name)
        `)
        .order('created_at', { ascending: false })
        .limit(MOVEMENTS_LIMIT);
      if (error) throw error;
      return data as Movement[];
    },
  });
  return { movements, isLoading, error };
}
