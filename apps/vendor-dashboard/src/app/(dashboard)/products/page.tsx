import type { Metadata } from 'next';

import { ProductTable } from '@/components/products/product-table';

export const metadata: Metadata = { title: 'Products' };

export default function ProductsPage() {
  return <ProductTable useBackend />;
}
