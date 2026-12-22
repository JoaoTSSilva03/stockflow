import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { QueryState } from '@/components/ui/QueryState';
import { QrCodeModal } from '@/components/domain/QrCodeModal';
import { WarehouseFormModal } from '@/components/domain/WarehouseFormModal';
import { WarehouseTree } from '@/components/domain/WarehouseTree';
import { useAuth } from '@/hooks/useAuth';
import { useWarehouses } from '@/hooks/useWarehouses';
import type { Warehouse } from '@/types';

export default function WarehousesList() {
  const { warehouses, isLoading, error } = useWarehouses();
  const { hasRole } = useAuth();
  const canManage = hasRole('admin', 'gestor');
  // undefined = fechado; null = armazém de topo
  const [parent, setParent] = useState<Warehouse | null | undefined>(undefined);
  const [qrWarehouse, setQrWarehouse] = useState<Warehouse | null>(null);

  if (isLoading || error) return <QueryState error={error} />;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-text-secondary">
          {warehouses.length === 1 ? '1 armazém registado' : `${warehouses.length} armazéns registados`}
        </p>
        {canManage && (
          <Button icon={<Plus size={16} />} size="sm" onClick={() => setParent(null)}>Novo Armazém</Button>
        )}
      </div>

      <div className="bg-surface-raised border border-border rounded-xl p-4">
        <WarehouseTree
          warehouses={warehouses}
          onShowQr={setQrWarehouse}
          onAddChild={canManage ? setParent : undefined}
        />
      </div>

      {parent !== undefined && <WarehouseFormModal parent={parent} onClose={() => setParent(undefined)} />}
      {qrWarehouse && <QrCodeModal warehouse={qrWarehouse} onClose={() => setQrWarehouse(null)} />}
    </div>
  );
}
