import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, QrCode } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Table, type Column } from '@/components/ui/Table';
import { QueryState } from '@/components/ui/QueryState';
import { QrCodeModal } from '@/components/domain/QrCodeModal';
import { useWarehouseInventory, useWarehouses, type InventoryItemWithProduct } from '@/hooks/useWarehouses';
import { WAREHOUSE_TYPE_LABEL } from '@/lib/constants';
import { formatCurrency } from '@/utils/formatters';

export default function WarehouseDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [showQr, setShowQr] = useState(false);
  const { warehousesFlat, isLoading, error } = useWarehouses();
  const warehouse = warehousesFlat.find(w => w.id === id);
  const { data: inventory = [], isLoading: loadingInventory, error: inventoryError } = useWarehouseInventory(id!);

  if (isLoading || error) return <QueryState error={error} />;

  if (!warehouse) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-text-muted">
        <p>Armazém não encontrado</p>
        <button onClick={() => navigate('/armazens')} className="mt-3 text-accent hover:underline cursor-pointer">Voltar</button>
      </div>
    );
  }

  const totalItems = inventory.reduce((s, i) => s + i.quantity, 0);

  const columns: Column<InventoryItemWithProduct>[] = [
    {
      key: 'product',
      header: 'Produto',
      render: (inv) => {
        const p = inv.product;
        return (
          <div>
            <p className="font-medium">{p.name}</p>
            <p className="text-xs text-text-muted font-mono">{p.sku}</p>
          </div>
        );
      },
    },
    {
      key: 'quantity',
      header: 'Quantidade',
      render: (inv) => {
        const p = inv.product;
        const isLow = inv.quantity < p.min_stock;
        return (
          <div className="flex items-center gap-2">
            <span className="font-mono">{inv.quantity}</span>
            {isLow && <Badge variant="danger" dot>Baixo</Badge>}
          </div>
        );
      },
      sortable: true,
      sortFn: (a, b) => a.quantity - b.quantity,
    },
    {
      key: 'value',
      header: 'Valor',
      render: (inv) => {
        const p = inv.product;
        return <span className="font-mono text-text-secondary">{formatCurrency(p.cost_price * inv.quantity)}</span>;
      },
      className: 'hidden sm:table-cell',
    },
  ];

  return (
    <div className="space-y-6">
      <button
        onClick={() => navigate('/armazens')}
        className="flex items-center gap-1.5 text-sm text-text-muted hover:text-text-primary transition-colors cursor-pointer"
      >
        <ArrowLeft size={16} /> Voltar
      </button>

      {/* Header */}
      <div className="bg-surface-raised border border-border rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Badge variant="accent">{WAREHOUSE_TYPE_LABEL[warehouse.type]}</Badge>
          <h2 className="text-xl font-bold mt-2">{warehouse.name}</h2>
          <p className="text-sm text-text-muted mt-1">{totalItems} unidades · {inventory.length} produtos</p>
        </div>
        <Button variant="secondary" icon={<QrCode size={16} />} onClick={() => setShowQr(true)}>
          Ver QR Code
        </Button>
      </div>

      {/* Inventory */}
      <div>
        <h3 className="text-sm font-semibold text-text-secondary mb-3">Inventário</h3>
        {loadingInventory || inventoryError ? <QueryState error={inventoryError} /> : <Table
          columns={columns}
          data={inventory}
          keyExtractor={(inv) => inv.id}
          onRowClick={(inv) => navigate(`/produtos/${inv.product_id}`)}
          emptyMessage="Sem produtos nesta localização"
        />}
      </div>

      {showQr && <QrCodeModal warehouse={warehouse} onClose={() => setShowQr(false)} />}
    </div>
  );
}
