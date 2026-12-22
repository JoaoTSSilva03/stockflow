import { useState } from 'react';
import { Check, X, Plus } from 'lucide-react';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Table, type Column } from '@/components/ui/Table';
import { QueryState } from '@/components/ui/QueryState';
import { ReturnFormModal } from '@/components/domain/ReturnFormModal';
import { useAuth } from '@/hooks/useAuth';
import { useReturns } from '@/hooks/useReturns';
import { formatDateTime } from '@/utils/formatters';
import type { Return, ReturnStatus } from '@/types';

const statusConfig: Record<ReturnStatus, { label: string; variant: 'warning' | 'success' | 'danger' }> = {
  pending: { label: 'Pendente', variant: 'warning' },
  restocked: { label: 'Reintegrado', variant: 'success' },
  scrapped: { label: 'Abatido', variant: 'danger' },
};

export default function Returns() {
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selected, setSelected] = useState<Return | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const { returns, isLoading, error, resolveReturn } = useReturns();
  const { hasRole } = useAuth();
  const canResolve = hasRole('admin', 'gestor');

  const filtered = returns.filter(r =>
    statusFilter === 'all' || r.status === statusFilter
  );

  const handleResolve = (action: 'restock' | 'scrap') => {
    if (!selected) return;
    resolveReturn.mutate({ id: selected.id, action }, { onSuccess: () => setSelected(null) });
  };

  const columns: Column<Return>[] = [
    {
      key: 'date', header: 'Data',
      render: (r) => <span className="text-xs">{formatDateTime(r.created_at)}</span>,
    },
    {
      key: 'product', header: 'Produto',
      render: (r) => <span className="font-medium">{r.product?.name || '—'}</span>,
    },
    {
      key: 'qty', header: 'Qtd',
      render: (r) => <span className="font-mono">{r.quantity}</span>,
    },
    {
      key: 'reason', header: 'Razão',
      render: (r) => <span className="text-text-secondary text-sm">{r.reason || '—'}</span>,
      className: 'hidden sm:table-cell',
    },
    {
      key: 'user', header: 'Registado por',
      render: (r) => <span className="text-text-muted">{r.user?.name || '—'}</span>,
      className: 'hidden md:table-cell',
    },
    {
      key: 'status', header: 'Estado',
      render: (r) => {
        const cfg = statusConfig[r.status];
        return <Badge variant={cfg.variant} dot>{cfg.label}</Badge>;
      },
    },
  ];

  if (isLoading || error) return <QueryState error={error} />;

  return (
    <div className="space-y-5">
      <div className="flex items-end gap-3">
        <Select
          label="Estado"
          options={[
            { value: 'all', label: 'Todos' },
            { value: 'pending', label: 'Pendentes' },
            { value: 'restocked', label: 'Reintegrados' },
            { value: 'scrapped', label: 'Abatidos' },
          ]}
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value)}
        />
        {hasRole('admin', 'gestor', 'caixa') && (
          <Button icon={<Plus size={16} />} size="sm" onClick={() => setShowCreate(true)}>Nova Devolução</Button>
        )}
      </div>

      <Table
        columns={columns}
        data={filtered}
        keyExtractor={(r) => r.id}
        onRowClick={canResolve ? (r) => {
          if (r.status !== 'pending') return;
          resolveReturn.reset();
          setSelected(r);
        } : undefined}
      />

      {showCreate && <ReturnFormModal onClose={() => setShowCreate(false)} />}

      {/* Resolve modal */}
      <Modal open={!!selected} onClose={() => setSelected(null)} title="Resolver Devolução" size="sm">
        {selected && (
          <div className="space-y-4">
            <div>
              <p className="text-sm text-text-secondary">Produto</p>
              <p className="font-medium">{selected.product?.name}</p>
            </div>
            <div>
              <p className="text-sm text-text-secondary">Razão</p>
              <p>{selected.reason || '—'}</p>
            </div>
            <div>
              <p className="text-sm text-text-secondary">Quantidade</p>
              <p className="font-mono">{selected.quantity} {selected.product?.unit}</p>
            </div>

            {resolveReturn.error && <p className="text-sm text-danger">{resolveReturn.error.message}</p>}

            <div className="flex gap-3 pt-2">
              <Button
                variant="success"
                icon={<Check size={16} />}
                onClick={() => handleResolve('restock')}
                className="flex-1"
                disabled={resolveReturn.isPending}
              >
                Reintegrar
              </Button>
              <Button
                variant="danger"
                icon={<X size={16} />}
                onClick={() => handleResolve('scrap')}
                className="flex-1"
                disabled={resolveReturn.isPending}
              >
                Abater
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
