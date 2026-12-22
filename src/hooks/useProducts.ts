import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { db } from '@/lib/dexie';
import { errorMessage, isNetworkMessage } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import type { Batch, InventoryItem, Movement, NewProductFormData, Product, ProductWithStock } from '@/types';

export function useProducts() {
  const { data: products = [], isLoading, error } = useQuery({
    queryKey: ['products'],
    queryFn: async (): Promise<ProductWithStock[]> => {
      const { data, error } = await supabase
        .from('products')
        .select('*, inventory(quantity)')
        .eq('active', true)
        .order('name');
      if (error) throw error;
      return data.map(({ inventory, ...product }) => ({
        ...product,
        total_stock: (inventory as { quantity: number }[]).reduce((sum, i) => sum + i.quantity, 0),
      }));
    },
  });
  return { products, isLoading, error };
}

export function useProduct(id: string) {
  return useQuery({
    queryKey: ['products', id],
    queryFn: async () => {
      const [product, inventory, batches, movements] = await Promise.all([
        supabase.from('products').select('*').eq('id', id).maybeSingle(),
        supabase.from('inventory').select('*, warehouse:warehouses(id, name)').eq('product_id', id).gt('quantity', 0),
        supabase.from('batches').select('*, warehouse:warehouses(id, name)').eq('product_id', id).gt('quantity', 0).order('expiry_date'),
        supabase.from('movements').select('*, user:profiles(id, name)').eq('product_id', id)
          .order('created_at', { ascending: false }).limit(100),
      ]);
      const error = product.error ?? inventory.error ?? batches.error ?? movements.error;
      // Um endereço com um id mal formado é o mesmo que um produto inexistente
      if (error?.code === '22P02') return null;
      if (error) throw error;
      if (!product.data) return null;
      return {
        product: product.data as Product,
        inventory: inventory.data as InventoryItem[],
        batches: batches.data as Batch[],
        movements: movements.data as Movement[],
      };
    },
  });
}

export function useCreateProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (form: NewProductFormData): Promise<Product> => {
      const { data, error } = await supabase
        .from('products')
        .insert({
          ...form,
          name: form.name.trim(),
          sku: form.sku.trim(),
          barcode: form.barcode?.trim() || null, // '' violaria a unicidade
        })
        .select()
        .single();
      if (error) throw new Error(errorMessage(error));
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['alerts'] });
    },
  });
}

/** Procura no servidor e, sem ligação, na cópia guardada no dispositivo. */
export async function findProductByBarcode(barcode: string): Promise<Product | null> {
  if (navigator.onLine) {
    const { data, error } = await supabase
      .from('products').select('*').eq('barcode', barcode).eq('active', true).maybeSingle();
    if (!error) return data;
    if (!isNetworkMessage(error.message)) throw new Error(errorMessage(error));
  }
  return (await db.cachedProducts.where('barcode').equals(barcode).first()) ?? null;
}
