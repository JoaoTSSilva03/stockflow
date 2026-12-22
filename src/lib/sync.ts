import { db } from './dexie';
import { sendMovement } from './movements';
import { supabase } from './supabase';

let running: Promise<number> | null = null;

/** Envia as operações pendentes do utilizador, por ordem. Devolve quantas seguiram. */
export function syncPendingOperations(userId: string): Promise<number> {
  running ??= sendAll(userId).finally(() => { running = null; });
  return running;
}

async function sendAll(userId: string): Promise<number> {
  if (!navigator.onLine) return 0;
  let sent = 0;

  const operations = (await db.pendingOps.where('user_id').equals(userId).sortBy('id'))
    .filter(op => op.status === 'pending');

  for (const op of operations) {
    const result = await sendMovement(op.payload);
    if (result.ok) {
      await db.pendingOps.delete(op.id!);
      sent++;
    } else if (result.retry) {
      break; // Sem ligação: tentar mais tarde, mantendo a ordem
    } else {
      // Recusada (ex.: stock insuficiente): repetir sozinha não resolve
      await db.pendingOps.update(op.id!, { status: 'error', error_message: result.message });
    }
  }
  return sent;
}

/** Guarda no dispositivo o que o scanner precisa para funcionar sem ligação. */
export async function refreshOfflineCache(): Promise<void> {
  const [products, warehouses, inventory] = await Promise.all([
    supabase.from('products').select('*').eq('active', true),
    supabase.from('warehouses').select('*').eq('active', true),
    supabase.from('inventory').select('*'),
  ]);
  if (products.error || warehouses.error || inventory.error) return;

  await db.transaction('rw', db.cachedProducts, db.cachedWarehouses, db.cachedInventory, async () => {
    await Promise.all([db.cachedProducts.clear(), db.cachedWarehouses.clear(), db.cachedInventory.clear()]);
    await db.cachedProducts.bulkPut(products.data);
    await db.cachedWarehouses.bulkPut(warehouses.data);
    await db.cachedInventory.bulkPut(inventory.data);
  });
}
