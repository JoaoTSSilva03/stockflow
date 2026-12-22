import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { CloudUpload, Wifi, WifiOff } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useAuth } from '@/hooks/useAuth';
import { useInvalidateStock, useOnline } from '@/hooks/useSync';
import { db } from '@/lib/dexie';
import { syncPendingOperations } from '@/lib/sync';
import { formatDateTime } from '@/utils/formatters';

/** Estado da ligação e movimentos que ainda não chegaram ao servidor. */
export function SyncStatus() {
  const { user } = useAuth();
  const online = useOnline();
  const invalidate = useInvalidateStock();
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const userId = user?.id ?? '';
  const operations = useLiveQuery(
    () => db.pendingOps.where('user_id').equals(userId).sortBy('id'), [userId], [],
  );
  const failed = operations.filter(op => op.status === 'error').length;

  const retry = async () => {
    setSending(true);
    try {
      await db.pendingOps.where('user_id').equals(userId).modify({ status: 'pending', error_message: undefined });
      if (await syncPendingOperations(userId) > 0) invalidate();
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <div className="flex items-center gap-1.5 text-xs text-text-muted">
        {online ? <Wifi size={14} className="text-success" /> : <WifiOff size={14} className="text-danger" />}
        <span className="hidden sm:inline">{online ? 'Online' : 'Offline'}</span>
      </div>

      {operations.length > 0 && (
        <button onClick={() => setOpen(true)} className="cursor-pointer" title="Movimentos por enviar">
          <Badge variant={failed > 0 ? 'danger' : 'warning'}>
            <CloudUpload size={12} /> {operations.length} por enviar
          </Badge>
        </button>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Movimentos por enviar">
        {operations.length === 0 ? (
          <p className="text-sm text-text-secondary">Está tudo enviado.</p>
        ) : (
          <div className="space-y-4">
            <ul className="space-y-2 max-h-80 overflow-y-auto">
              {operations.map(op => (
                <li key={op.id} className="flex items-start gap-3 p-3 rounded-lg bg-surface-overlay/50">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium">{op.label ?? 'Movimento'}</p>
                    <p className="text-xs text-text-muted">{formatDateTime(op.created_at)}</p>
                    {op.error_message && <p className="text-xs text-danger mt-1">{op.error_message}</p>}
                  </div>
                  {op.status === 'error' && (
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => {
                        if (confirm('Descartar este movimento? Não será registado.')) db.pendingOps.delete(op.id!);
                      }}
                    >
                      Descartar
                    </Button>
                  )}
                </li>
              ))}
            </ul>
            <Button className="w-full" onClick={retry} loading={sending} disabled={!online}>Tentar enviar</Button>
          </div>
        )}
      </Modal>
    </>
  );
}
