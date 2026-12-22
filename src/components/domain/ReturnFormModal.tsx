import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { useProducts } from '@/hooks/useProducts';
import { useReturns } from '@/hooks/useReturns';
import { useWarehouses } from '@/hooks/useWarehouses';

export function ReturnFormModal({ onClose }: { onClose: () => void }) {
  const { products } = useProducts();
  const { warehousesFlat } = useWarehouses();
  const { createReturn } = useReturns();
  const [form, setForm] = useState({ product_id: '', warehouse_id: '', quantity: '1', reason: '' });
  const update = (field: keyof typeof form) =>
    (e: { target: { value: string } }) => setForm(f => ({ ...f, [field]: e.target.value }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    createReturn.mutate(
      { ...form, quantity: Number(form.quantity), reason: form.reason.trim() },
      { onSuccess: onClose },
    );
  };

  return (
    <Modal open onClose={onClose} title="Nova Devolução" size="sm">
      <form onSubmit={submit} className="space-y-4">
        <Select
          label="Produto" required value={form.product_id} onChange={update('product_id')}
          options={[{ value: '', label: 'Escolhe um produto' }, ...products.map(p => ({ value: p.id, label: p.name }))]}
        />
        <Select
          label="Local" required value={form.warehouse_id} onChange={update('warehouse_id')}
          options={[{ value: '', label: 'Escolhe onde fica guardado' }, ...warehousesFlat.map(w => ({ value: w.id, label: w.name }))]}
        />
        <Input label="Quantidade" type="number" min="1" step="1" required value={form.quantity} onChange={update('quantity')} />
        <Input label="Razão" placeholder="Ex: Embalagem danificada" required value={form.reason} onChange={update('reason')} />
        {createReturn.error && <p className="text-sm text-danger">{createReturn.error.message}</p>}
        <div className="flex gap-3 pt-2">
          <Button type="submit" className="flex-1" loading={createReturn.isPending}>Registar</Button>
          <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
        </div>
      </form>
    </Modal>
  );
}
