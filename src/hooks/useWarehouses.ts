import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { db } from '@/lib/dexie';
import { errorMessage, isNetworkMessage } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import type { InventoryItem, Product, Warehouse, WarehouseType } from '@/types';

export type InventoryItemWithProduct = InventoryItem & { product: Product };

function buildTree(flat: Warehouse[]): Warehouse[] {
  const nodes = new Map(flat.map(w => [w.id, { ...w, children: [] as Warehouse[] }]));
  const roots: Warehouse[] = [];
  for (const node of nodes.values()) {
    const parent = node.parent_id ? nodes.get(node.parent_id) : undefined;
    (parent ? parent.children : roots).push(node);
  }
  return roots;
}

export function useWarehouses() {
  const { data: warehousesFlat = [], isLoading, error } = useQuery({
    queryKey: ['warehouses'],
    queryFn: async (): Promise<Warehouse[]> => {
      const { data, error } = await supabase.from('warehouses').select('*').eq('active', true).order('name');
      if (error) throw error;
      return data;
    },
  });
  return { warehouses: buildTree(warehousesFlat), warehousesFlat, isLoading, error };
}

const newQrCode = () => `QR-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;

export function useCreateWarehouse() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (form: { name: string; type: WarehouseType; parent_id: string | null }) => {
      const { error } = await supabase
        .from('warehouses')
        .insert({ ...form, name: form.name.trim(), qr_code: newQrCode() });
      if (error) throw new Error(errorMessage(error));
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['warehouses'] }),
  });
}

/** Atribui um QR Code às localizações que ainda não têm. */
export function useAssignQrCode() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string): Promise<string> => {
      const { data, error } = await supabase
        .from('warehouses').update({ qr_code: newQrCode() }).eq('id', id).select('qr_code').single();
      if (error) throw new Error(errorMessage(error));
      return data.qr_code;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['warehouses'] }),
  });
}

export function useWarehouseInventory(warehouseId: string) {
  return useQuery({
    queryKey: ['inventory', warehouseId],
    queryFn: () => getInventoryByWarehouse(warehouseId),
  });
}

export async function findWarehouseByQrCode(qrCode: string): Promise<Warehouse | null> {
  if (navigator.onLine) {
    const { data, error } = await supabase
      .from('warehouses').select('*').eq('qr_code', qrCode).eq('active', true).maybeSingle();
    if (!error) return data;
    if (!isNetworkMessage(error.message)) throw new Error(errorMessage(error));
  }
  return (await db.cachedWarehouses.where('qr_code').equals(qrCode).first()) ?? null;
}

export async function getInventoryByWarehouse(warehouseId: string): Promise<InventoryItemWithProduct[]> {
  if (navigator.onLine) {
    const { data, error } = await supabase
      .from('inventory')
      .select('*, product:products!inner(*)')
      .eq('warehouse_id', warehouseId)
      .gt('quantity', 0);
    if (!error) {
      return (data as InventoryItemWithProduct[]).sort((a, b) => a.product.name.localeCompare(b.product.name));
    }
    if (!isNetworkMessage(error.message)) throw new Error(errorMessage(error));
  }
  return getCachedInventory(warehouseId);
}

/** Stock guardado no dispositivo, já com os movimentos que esperam envio. */
async function getCachedInventory(warehouseId: string): Promise<InventoryItemWithProduct[]> {
  const items = new Map(
    (await db.cachedInventory.where('warehouse_id').equals(warehouseId).toArray()).map(i => [i.product_id, { ...i }]),
  );
  for (const { payload } of await db.pendingOps.where('status').equals('pending').toArray()) {
    if (payload.p_warehouse_id !== warehouseId) continue;
    const productId = payload.p_product_id as string;
    const item = items.get(productId) ?? {
      id: `local-${productId}`, product_id: productId, warehouse_id: warehouseId, quantity: 0, updated_at: '',
    };
    const quantity = payload.p_quantity as number;
    item.quantity += payload.p_type === 'in' ? quantity : -quantity;
    items.set(productId, item);
  }
  const products = new Map((await db.cachedProducts.toArray()).map(p => [p.id, p]));
  return [...items.values()]
    .flatMap(item => {
      const product = products.get(item.product_id);
      return product && item.quantity > 0 ? [{ ...item, product }] : [];
    })
    .sort((a, b) => a.product.name.localeCompare(b.product.name));
}
