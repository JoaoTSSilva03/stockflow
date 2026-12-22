import type { MovementType, WarehouseType } from '@/types';

// Têm de corresponder às restrições "check" da base de dados.
export const UNIT_OPTIONS = [
  { value: 'un', label: 'Unidade (un)' },
  { value: 'kg', label: 'Quilograma (kg)' },
  { value: 'l', label: 'Litro (l)' },
  { value: 'cx', label: 'Caixa (cx)' },
  { value: 'pack', label: 'Pack' },
];

export const WAREHOUSE_TYPE_LABEL: Record<WarehouseType, string> = {
  storage: 'Armazém',
  corridor: 'Corredor',
  shelf: 'Prateleira',
  zone: 'Zona',
  store: 'Loja',
};

export const MOVEMENT_TYPE: Record<MovementType, {
  label: string;
  variant: 'success' | 'danger' | 'accent' | 'warning';
  sign: string;
}> = {
  in: { label: 'Entrada', variant: 'success', sign: '+' },
  out: { label: 'Saída', variant: 'danger', sign: '-' },
  transfer: { label: 'Transferência', variant: 'accent', sign: '' },
  adjustment: { label: 'Ajuste', variant: 'warning', sign: '=' },
};

export const CATEGORIES = ['Bebidas', 'Alimentação', 'Lacticínios', 'Limpeza', 'Higiene', 'Outro'];
export const CATEGORY_OPTIONS = CATEGORIES.map(c => ({ value: c, label: c }));
