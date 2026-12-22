import Dexie, { type Table } from 'dexie';
import type { InventoryItem, Product, Warehouse } from '@/types';

export interface PendingOperation {
  id?: number;
  type: 'movement';
  /** Quem registou: a fila só é enviada na sessão desta pessoa. */
  user_id: string;
  payload: Record<string, unknown>;
  /** 'error' = recusada pelo servidor; espera decisão do utilizador. */
  status: 'pending' | 'error';
  error_message?: string;
  /** Texto para mostrar na lista de operações por enviar. */
  label?: string;
  created_at: string;
}

class StockDB extends Dexie {
  pendingOps!: Table<PendingOperation, number>;
  cachedProducts!: Table<Product, string>;
  cachedWarehouses!: Table<Warehouse, string>;
  cachedInventory!: Table<InventoryItem, string>;

  constructor() {
    super('stockflow');
    this.version(1).stores({
      pendingOps: '++id, status, type, created_at',
      cachedProducts: 'id, sku, barcode'
    });
    this.version(2).stores({
      pendingOps: '++id, status, user_id, created_at',
      cachedProducts: 'id, sku, barcode',
      cachedWarehouses: 'id, qr_code',
      cachedInventory: 'id, warehouse_id, product_id',
    }).upgrade(async tx => {
      // As operações antigas traziam o utilizador no pedido e não tinham identificador.
      await tx.table('pendingOps').toCollection().modify(op => {
        op.user_id = op.payload.p_user_id ?? '';
        delete op.payload.p_user_id;
        op.payload.p_client_id = crypto.randomUUID();
      });
    });
  }
}

export const db = new StockDB();
