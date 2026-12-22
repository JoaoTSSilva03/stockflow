interface ApiError {
  message: string;
  code?: string;
}

// Traduz os erros mais comuns da base de dados para mensagens compreensíveis.
export function errorMessage(error: unknown): string {
  const { message, code } = (error ?? {}) as Partial<ApiError>;
  if (code === '23505') {
    if (message?.includes('sku')) return 'Já existe um produto com este SKU.';
    if (message?.includes('barcode')) return 'Já existe um produto com este código de barras.';
    if (message?.includes('qr_code')) return 'Já existe uma localização com este QR Code.';
    return 'Este registo já existe.';
  }
  if (code === '42501') return 'Não tens permissão para esta operação.';
  if (isNetworkMessage(message)) return 'Sem ligação ao servidor. Tenta novamente.';
  return message || 'Ocorreu um erro inesperado.';
}

export function isNetworkMessage(message?: string): boolean {
  return /failed to fetch|networkerror|load failed|fetch failed/i.test(message ?? '');
}
