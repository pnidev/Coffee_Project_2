/**
 * Format integer VND amount into readable Vietnamese currency string.
 * Example: 39000 -> "39.000đ"
 */
export function formatVND(amount: number): string {
  const safeAmount = Math.round(Number.isFinite(amount) ? amount : 0);
  const formatted = new Intl.NumberFormat('vi-VN').format(safeAmount);
  return `${formatted}đ`;
}

/**
 * Parse digits from user input string into an integer VND amount.
 */
export function parseVNDInput(raw: string): number {
  const digitsOnly = raw.replace(/[^\d]/g, '');
  if (!digitsOnly) return 0;
  const parsed = Number.parseInt(digitsOnly, 10);
  return Number.isFinite(parsed) ? parsed : 0;
}
