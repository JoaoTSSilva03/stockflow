import { db } from './dexie';
import { errorMessage } from './errors';
import { supabase } from './supabase';
import type { MovementType } from '@/types';

export interface NewMovement {
  product_id: string;
  warehouse_id: string;
  type: MovementType;
  quantity: number;
  destination_warehouse_id?: string | null;
  notes?: string | null;
  /** Descrição para a lista de operações por enviar. */
  label?: string;
}

export type SendResult = { ok: true } | { ok: false; retry: boolean; message: string };

/** Envia um movimento. `retry` indica que a falha é da ligação e não do pedido. */
export async function sendMovement(payload: Record<string, unknown>): Promise<SendResult> {
  const { error, status } = await supabase.rpc('create_movement_once', payload);
  if (!error) return { ok: true };
  // 0 = sem resposta; 401 = sessão por renovar; 5xx = servidor indisponível
  const retry = status === 0 || status === 401 || status === 408 || status === 429 || status >= 500;
  return { ok: false, retry, message: errorMessage(error) };
}

/**
 * Regista um movimento. Sem ligação fica na fila local, com o mesmo
 * identificador, por isso reenviá-lo nunca altera o stock duas vezes.
 */
export async function registerMovement(movement: NewMovement, userId: string): Promise<'sent' | 'queued'> {
  const payload = {
    p_client_id: crypto.randomUUID(),
    p_product_id: movement.product_id,
    p_warehouse_id: movement.warehouse_id,
    p_type: movement.type,
    p_quantity: movement.quantity,
    p_destination_warehouse_id: movement.destination_warehouse_id || null,
    p_notes: movement.notes || null,
  };

  if (navigator.onLine) {
    const result = await sendMovement(payload);
    if (result.ok) return 'sent';
    if (!result.retry) throw new Error(result.message);
  }

  await db.pendingOps.add({
    type: 'movement',
    user_id: userId,
    payload,
    status: 'pending',
    label: movement.label,
    created_at: new Date().toISOString(),
  });
  return 'queued';
}
