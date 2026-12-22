import { Bell } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAlerts } from '@/hooks/useAlerts';
import { SyncStatus } from './SyncStatus';

export function Header({ title }: { title: string }) {
  const navigate = useNavigate();
  const { alerts } = useAlerts();

  return (
    <header className="flex items-center justify-between px-6 py-4 border-b border-border bg-surface-raised/50 backdrop-blur-sm sticky top-0 z-30">
      <h1 className="text-lg font-semibold tracking-tight">{title}</h1>

      <div className="flex items-center gap-3">
        <SyncStatus />
        <button
          onClick={() => navigate('/#alertas')}
          aria-label={`${alerts.length} alertas ativos`}
          className="relative p-2 rounded-lg hover:bg-surface-overlay transition-colors cursor-pointer"
        >
          <Bell size={18} className="text-text-secondary" />
          {alerts.length > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full bg-danger text-[10px] text-white flex items-center justify-center font-bold">
              {alerts.length}
            </span>
          )}
        </button>
      </div>
    </header>
  );
}
