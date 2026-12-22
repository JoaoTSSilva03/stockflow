import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { useCreateWarehouse } from '@/hooks/useWarehouses';
import { WAREHOUSE_TYPE_LABEL } from '@/lib/constants';
import type { Warehouse, WarehouseType } from '@/types';

/** Cria um armazém ou, com `parent`, uma localização dentro dele. */
export function WarehouseFormModal({ parent, onClose }: { parent: Warehouse | null; onClose: () => void }) {
  const create = useCreateWarehouse();
  const [name, setName] = useState('');
  const [type, setType] = useState<WarehouseType>(
    !parent ? 'storage' : parent.type === 'corridor' ? 'shelf' : 'corridor',
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim()) create.mutate({ name, type, parent_id: parent?.id ?? null }, { onSuccess: onClose });
  };

  return (
    <Modal open onClose={onClose} title={parent ? `Nova localização em ${parent.name}` : 'Novo Armazém'} size="sm">
      <form onSubmit={submit} className="space-y-4">
        <Input label="Nome" placeholder="Ex: Prateleira A3" value={name} onChange={e => setName(e.target.value)} autoFocus required />
        <Select
          label="Tipo"
          options={Object.entries(WAREHOUSE_TYPE_LABEL).map(([value, label]) => ({ value, label }))}
          value={type}
          onChange={e => setType(e.target.value as WarehouseType)}
        />
        {create.error && <p className="text-sm text-danger">{create.error.message}</p>}
        <div className="flex gap-3 pt-2">
          <Button type="submit" className="flex-1" loading={create.isPending} disabled={!name.trim()}>Criar</Button>
          <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
        </div>
      </form>
    </Modal>
  );
}
