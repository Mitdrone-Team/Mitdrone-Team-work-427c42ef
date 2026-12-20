import type { Metadata } from 'next';

import { ProductForm } from '@/components/products/product-form';

export const metadata: Metadata = { title: 'Edit product' };

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  return <ProductForm productId={(await params).id} />;
}
