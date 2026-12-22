// ── Roles ──
export type UserRole = 'admin' | 'gestor' | 'caixa' | 'auditor';

// ── Entities ──
export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  active?: boolean;
  created_at: string;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  category: string | null;
  unit: string;
  cost_price: number;
  min_stock: number;
  barcode: string | null;
  created_at: string;
}

export interface ProductWithStock extends Product {
  total_stock: number;
}

export type WarehouseType = 'storage' | 'shelf' | 'corridor' | 'zone' | 'store';

export interface Warehouse {
  id: string;
  name: string;
  parent_id: string | null;
  type: WarehouseType;
  qr_code: string | null;
  created_at: string;
  children?: Warehouse[];
}

export interface InventoryItem {
  id: string;
  product_id: string;
  warehouse_id: string;
  quantity: number;
  updated_at: string;
  product?: Product;
  warehouse?: Warehouse;
}

export interface Batch {
  id: string;
  product_id: string;
  warehouse_id: string | null;
  batch_code: string;
  expiry_date: string;
  quantity: number;
  created_at: string;
  warehouse?: Pick<Warehouse, 'id' | 'name'> | null;
}

export type MovementType = 'in' | 'out' | 'transfer' | 'adjustment';

export interface Movement {
  id: string;
  product_id: string;
  warehouse_id: string;
  type: MovementType;
  quantity: number;
  user_id: string;
  notes: string | null;
  created_at: string;
  destination_warehouse_id?: string | null;
  product?: Pick<Product, 'id' | 'name' | 'sku'> | null;
  warehouse?: Pick<Warehouse, 'id' | 'name'> | null;
  user?: Pick<User, 'id' | 'name'> | null;
}

export type ReturnStatus = 'pending' | 'restocked' | 'scrapped';

export interface Return {
  id: string;
  product_id: string;
  warehouse_id: string | null;
  quantity: number;
  reason: string | null;
  status: ReturnStatus;
  user_id: string;
  created_at: string;
  product?: Pick<Product, 'id' | 'name' | 'unit'> | null;
  warehouse?: Pick<Warehouse, 'id' | 'name'> | null;
  user?: Pick<User, 'id' | 'name'> | null;
}

export interface AuditLog {
  id: string;
  entity: string;
  entity_id: string;
  action: string;
  user_id: string;
  diff: Record<string, unknown> | null;
  created_at: string;
}

// ── Scanner ──
export type ScanMode = 'location' | 'product';

export interface NewProductFormData {
  barcode: string | null;
  name: string;
  sku: string;
  category: string;
  unit: string;
  cost_price: number;
  min_stock: number;
}

// ── Dashboard ──
export interface DashboardKPIs {
  total_products: number;
  total_capital: number;
  movements_today: number;
  active_alerts: number;
}

// Linha da vista alerts_view
export interface Alert {
  alert_type: 'low_stock' | 'expiring_batch';
  entity_id: string;
  title: string;
  description: string | null;
  expiry_date: string | null;
  severity: number;
}
