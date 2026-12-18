import { safeNextPath } from '@mitdrone/auth';

export function resolvePostAuthPath(
  next: string | null | undefined,
  cartItemCount: number,
): string {
  const safeNext = safeNextPath(next, '');
  if (safeNext) return safeNext;
  return cartItemCount > 0 ? '/cart' : '/shop';
}
