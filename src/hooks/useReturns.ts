import { useMutation, useQuery } from '@tanstack/react-query';
import { errorMessage } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import { useAuth } from './useAuth';
import { useInvalidateStock } from './useSync';
import type { Return } from '@/types';

export function useReturns() {
  const { user } = useAuth();
  const invalidate = useInvalidateStock();

  const { data: returns = [], isLoading, error } = useQuery({
    queryKey: ['returns'],
    queryFn: async (): Promise<Return[]> => {
      const { data, error } = await supabase
        .from('returns')
        .select(`
          *,
          product:products(id, name, unit),
          warehouse:warehouses(id, name),
          user:profiles!returns_user_id_fkey(id, name)
        `)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data as Return[];
    },
  });

  const createReturn = useMutation({
    mutationFn: async (form: { product_id: string; warehouse_id: string; quantity: number; reason: string }) => {
      const { error } = await supabase.from('returns').insert({ ...form, user_id: user!.id });
      if (error) throw new Error(errorMessage(error));
    },
    onSuccess: invalidate,
  });

  const resolveReturn = useMutation({
    mutationFn: async ({ id, action }: { id: string; action: 'restock' | 'scrap' }) => {
      const { error } = await supabase.rpc('resolve_return', { p_return_id: id, p_action: action });
      if (error) throw new Error(errorMessage(error));
    },
    onSuccess: invalidate,
  });

  return { returns, isLoading, error, createReturn, resolveReturn };
}
