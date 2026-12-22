/** Escapa um valor para CSV e impede que o Excel o execute como fórmula. */
function csvCell(value: unknown): string {
  let text = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

/** Gera CSV para o Excel em português: separador ";" e UTF-8 com BOM. */
export function toCsv(rows: unknown[][]): string {
  return '\uFEFF' + rows.map(row => row.map(csvCell).join(';')).join('\r\n');
}
