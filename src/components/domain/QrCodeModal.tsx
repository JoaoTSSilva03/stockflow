import { useRef } from 'react';
import { Download } from 'lucide-react';
import { QRCodeCanvas } from 'qrcode.react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useAssignQrCode } from '@/hooks/useWarehouses';
import { useAuth } from '@/hooks/useAuth';
import type { Warehouse } from '@/types';

export function QrCodeModal({ warehouse, onClose }: { warehouse: Warehouse; onClose: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { hasRole } = useAuth();
  const assign = useAssignQrCode();
  const code = warehouse.qr_code ?? assign.data;

  const download = () => {
    const link = document.createElement('a');
    link.href = canvasRef.current!.toDataURL('image/png');
    link.download = `${warehouse.name.replace(/[^\p{L}\p{N}]+/gu, '-')}-qr.png`;
    link.click();
  };

  return (
    <Modal open onClose={onClose} title={warehouse.name} size="sm">
      {code ? (
        <div className="flex flex-col items-center gap-4">
          <div className="bg-white p-4 rounded-lg">
            <QRCodeCanvas ref={canvasRef} value={code} size={220} marginSize={2} />
          </div>
          <p className="font-mono text-sm text-text-secondary">{code}</p>
          <Button icon={<Download size={16} />} onClick={download} className="w-full">Descarregar PNG</Button>
        </div>
      ) : (
        <div className="space-y-4 text-center">
          <p className="text-sm text-text-secondary">Esta localização ainda não tem QR Code.</p>
          {assign.error && <p className="text-sm text-danger">{assign.error.message}</p>}
          {hasRole('admin', 'gestor') && (
            <Button loading={assign.isPending} onClick={() => assign.mutate(warehouse.id)}>Gerar QR Code</Button>
          )}
        </div>
      )}
    </Modal>
  );
}
