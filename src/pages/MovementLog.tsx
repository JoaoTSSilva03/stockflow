import { useState } from 'react';
import { Download } from 'lucide-react';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Table, type Column } from '@/components/ui/Table';
import { QueryState } from '@/components/ui/QueryState';
import { MOVEMENTS_LIMIT, useMovements } from '@/hooks/useMovements';
import { MOVEMENT_TYPE } from '@/lib/constants';
import { toCsv } from '@/utils/csv';
import { formatDateTime } from '@/utils/formatters';
import type { Movement } from '@/types';

/** Opções de filtro: só quem ou o que aparece nos movimentos carregados. */
function optionsFrom(items: ({ id: string; name: string } | null | undefined)[]) {
  const names = new Map(items.flatMap(i => (i ? [[i.id, i.name] as const] : [])));
  return [
    { value: 'all', label: 'Todos' },
    ...[...names].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label)),
  ];
}

export default function MovementLog() {
  const [typeFilter, setTypeFilter] = useState('all');
  const [userFilter, setUserFilter] = useState('all');
  const [productFilter, setProductFilter] = useState('all');

  const { movements, isLoading, error } = useMovements();

  const filtered = movements.filter(m => {
    if (typeFilter !== 'all' && m.type !== typeFilter) return false;
    if (userFilter !== 'all' && m.user_id !== userFilter) return false;
    if (productFilter !== 'all' && m.product_id !== productFilter) return false;
    return true;
  });

  const exportCSV = () => {
    const csv = toCsv([
      ['Data', 'Utilizador', 'Tipo', 'Produto', 'SKU', 'Quantidade', 'Local', 'Notas'],
      ...filtered.map(m => [
        formatDateTime(m.created_at), m.user?.name, MOVEMENT_TYPE[m.type].label,
        m.product?.name, m.product?.sku, m.quantity, m.warehouse?.name, m.notes,
      ]),
    ]);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'movimentos.csv'; a.click();
    URL.revokeObjectURL(url);
  };

  const columns: Column<Movement>[] = [
    {
      key: 'date', header: 'Data/Hora',
      render: (m) => <span className="text-xs whitespace-nowrap">{formatDateTime(m.created_at)}</span>,
      sortable: true,
      sortFn: (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
    },
    {
      key: 'user', header: 'Utilizador',
      render: (m) => <span className="text-text-secondary">{m.user?.name || '—'}</span>,
      className: 'hidden sm:table-cell',
    },
    {
      key: 'type', header: 'Tipo',
      render: (m) => (
        <Badge variant={MOVEMENT_TYPE[m.type].variant}>{MOVEMENT_TYPE[m.type].label}</Badge>
      ),
    },
    {
      key: 'product', header: 'Produto',
      render: (m) => (
        <div>
          <p className="font-medium text-sm">{m.product?.name || '—'}</p>
          <p className="text-xs text-text-muted font-mono">{m.product?.sku}</p>
        </div>
      ),
    },
    {
      key: 'qty', header: 'Qtd',
      render: (m) => (
        <span className={`font-mono font-semibold ${m.type === 'in' ? 'text-success' : m.type === 'out' ? 'text-danger' : 'text-text-secondary'}`}>
          {MOVEMENT_TYPE[m.type].sign}{m.quantity}
        </span>
      ),
    },
    {
      key: 'location', header: 'Local',
      render: (m) => <span className="text-text-muted text-sm">{m.warehouse?.name || '—'}</span>,
      className: 'hidden md:table-cell',
    },
    {
      key: 'notes', header: 'Notas',
      render: (m) => <span className="text-text-muted text-xs">{m.notes || '—'}</span>,
      className: 'hidden lg:table-cell',
    },
  ];

  if (isLoading || error) return <QueryState error={error} />;

  return (
    <div className="space-y-5">
      {/* Filters */}
      <div className="flex flex-wrap items-end gap-3">
        <Select
          label="Tipo"
          options={[
            { value: 'all', label: 'Todos' },
            { value: 'in', label: 'Entradas' },
            { value: 'out', label: 'Saídas' },
            { value: 'transfer', label: 'Transferências' },
            { value: 'adjustment', label: 'Ajustes' },
          ]}
          value={typeFilter}
          onChange={e => setTypeFilter(e.target.value)}
        />
        <Select
          label="Utilizador"
          options={optionsFrom(movements.map(m => m.user))}
          value={userFilter}
          onChange={e => setUserFilter(e.target.value)}
        />
        <Select
          label="Produto"
          options={optionsFrom(movements.map(m => m.product))}
          value={productFilter}
          onChange={e => setProductFilter(e.target.value)}
        />
        <Button variant="ghost" size="sm" icon={<Download size={14} />} onClick={exportCSV}>
          CSV
        </Button>
      </div>

      <Table columns={columns} data={filtered} keyExtractor={(m) => m.id} />
      {movements.length === MOVEMENTS_LIMIT && (
        <p className="text-xs text-text-muted">A mostrar os {MOVEMENTS_LIMIT} movimentos mais recentes.</p>
      )}
    </div>
  );
}
