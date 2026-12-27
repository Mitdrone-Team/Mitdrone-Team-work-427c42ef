export function extractBackendItems(
  raw: unknown,
  keys: string[] = ['data', 'offers', 'assets', 'orders', 'reservations', 'products'],
): unknown[] {
  if (Array.isArray(raw)) return raw;
  if (!raw || typeof raw !== 'object') return [];
  for (const key of keys) {
    const items = (raw as Record<string, unknown>)[key];
    if (Array.isArray(items) && items.length > 0) return items;
  }
  return [];
}
