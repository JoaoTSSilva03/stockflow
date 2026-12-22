import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import type { DashboardKPIs } from '@/types';

const DAY_NAMES = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

interface OutMovement {
  quantity: number;
  created_at: string;
  product: { id: string; name: string; sku: string } | null;
}

function startOfDay(daysAgo: number): Date {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - daysAgo);
  return date;
}

function exitsPerDay(movements: OutMovement[]) {
  return Array.from({ length: 7 }, (_, i) => {
    const day = startOfDay(6 - i);
    return {
      day: DAY_NAMES[day.getDay()],
      saidas: movements
        .filter(m => new Date(m.created_at).toDateString() === day.toDateString())
        .reduce((sum, m) => sum + m.quantity, 0),
    };
  });
}

function topProducts(movements: OutMovement[]) {
  const totals = new Map<string, { product: NonNullable<OutMovement['product']>; quantity: number }>();
  for (const { product, quantity } of movements) {
    if (!product) continue;
    const entry = totals.get(product.id) ?? { product, quantity: 0 };
    entry.quantity += quantity;
    totals.set(product.id, entry);
  }
  return [...totals.values()].sort((a, b) => b.quantity - a.quantity).slice(0, 5);
}

export function useDashboard() {
  return useQuery({
    queryKey: ['dashboard'],
    queryFn: async () => {
      const [kpis, exits] = await Promise.all([
        supabase.rpc('get_dashboard_kpis'),
        supabase
          .from('movements')
          .select('quantity, created_at, product:products(id, name, sku)')
          .eq('type', 'out')
          .gte('created_at', startOfDay(29).toISOString())
          .order('created_at', { ascending: false }),
      ]);
      const error = kpis.error ?? exits.error;
      if (error) throw error;
      const movements = exits.data as unknown as OutMovement[];
      return {
        kpis: kpis.data as DashboardKPIs,
        chart: exitsPerDay(movements),
        topProducts: topProducts(movements),
      };
    },
  });
}
