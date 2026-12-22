import { AlertCircle, Loader2 } from 'lucide-react';
import { errorMessage } from '@/lib/errors';

/** Estado de carregamento ou de erro de uma consulta. */
export function QueryState({ error }: { error?: unknown }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-text-muted" role="status">
      {error ? (
        <>
          <AlertCircle size={32} className="text-danger" />
          <p className="text-sm">{errorMessage(error)}</p>
        </>
      ) : (
        <>
          <Loader2 size={28} className="animate-spin" />
          <p className="text-sm">A carregar...</p>
        </>
      )}
    </div>
  );
}
