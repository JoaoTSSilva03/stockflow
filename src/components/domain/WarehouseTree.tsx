import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, Warehouse as WarehouseIcon, CornerDownRight, Grid3X3, LayoutGrid, QrCode, Plus, Store, type LucideIcon } from 'lucide-react';
import { cn } from '@/utils/formatters';
import { WAREHOUSE_TYPE_LABEL } from '@/lib/constants';
import type { Warehouse, WarehouseType } from '@/types';

const typeIcons: Record<WarehouseType, LucideIcon> = {
  storage: WarehouseIcon,
  corridor: CornerDownRight,
  shelf: Grid3X3,
  zone: LayoutGrid,
  store: Store,
};

interface TreeActions {
  onShowQr: (warehouse: Warehouse) => void;
  /** Ausente quando o utilizador não pode criar localizações. */
  onAddChild?: (parent: Warehouse) => void;
}

interface WarehouseNodeProps extends TreeActions {
  warehouse: Warehouse;
  depth?: number;
}

function WarehouseNode({ warehouse, depth = 0, onShowQr, onAddChild }: WarehouseNodeProps) {
  const [expanded, setExpanded] = useState(depth === 0);
  const navigate = useNavigate();
  const hasChildren = warehouse.children && warehouse.children.length > 0;
  const Icon = typeIcons[warehouse.type];

  return (
    <div>
      <div
        className={cn(
          'flex items-center gap-2 px-3 py-2.5 rounded-lg transition-colors group',
          'hover:bg-surface-overlay cursor-pointer',
        )}
        style={{ paddingLeft: `${depth * 24 + 12}px` }}
      >
        {/* Expand toggle */}
        <button
          onClick={(e) => { e.stopPropagation(); setExpanded(!expanded); }}
          className={cn('size-5 flex items-center justify-center transition-transform', !hasChildren && 'invisible')}
        >
          <ChevronRight size={14} className={cn('text-text-muted transition-transform', expanded && 'rotate-90')} />
        </button>

        {/* Icon + Name */}
        <div
          className="flex items-center gap-2.5 flex-1 min-w-0"
          onClick={() => navigate(`/armazens/${warehouse.id}`)}
        >
          <Icon size={16} className="text-text-muted shrink-0" />
          <span className="text-sm font-medium truncate">{warehouse.name}</span>
          <span className="text-xs text-text-muted">{WAREHOUSE_TYPE_LABEL[warehouse.type]}</span>
        </div>

        {/* Actions */}
        <div className="flex lg:opacity-0 group-hover:opacity-100 focus-within:opacity-100 items-center gap-1">
          <button
            onClick={(e) => { e.stopPropagation(); onShowQr(warehouse); }}
            className="p-1 rounded text-text-muted hover:text-accent transition-colors cursor-pointer"
            title="Ver QR Code"
          >
            <QrCode size={14} />
          </button>
          {onAddChild && warehouse.type !== 'shelf' && (
            <button
              onClick={(e) => { e.stopPropagation(); onAddChild(warehouse); }}
              className="p-1 rounded text-text-muted hover:text-accent transition-colors cursor-pointer"
              title="Adicionar localização"
            >
              <Plus size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Children */}
      {expanded && hasChildren && (
        <div>
          {warehouse.children!.map(child => (
            <WarehouseNode key={child.id} warehouse={child} depth={depth + 1} onShowQr={onShowQr} onAddChild={onAddChild} />
          ))}
        </div>
      )}
    </div>
  );
}

export function WarehouseTree({ warehouses, ...actions }: { warehouses: Warehouse[] } & TreeActions) {
  return (
    <div className="space-y-1">
      {warehouses.map(w => (
        <WarehouseNode key={w.id} warehouse={w} {...actions} />
      ))}
    </div>
  );
}
