'use client';

import { Button, cn, toast, type ButtonProps } from '@mitdrone/ui';
import { Check, ShoppingCart } from 'lucide-react';
import { useState } from 'react';

import type { Product, Variant } from '@mitdrone/types';

import { useCartStore } from '@/stores/cart';

export type CartProduct = Pick<
  Product,
  'id' | 'slug' | 'title' | 'vendorId' | 'images' | 'price' | 'inventory'
>;

interface Props extends Omit<ButtonProps, 'onClick' | 'children'> {
  product: CartProduct;
  productVariant?: Pick<Variant, 'id' | 'name' | 'price' | 'inventory'> | undefined;
  quantity?: number;
  /** Circular icon-only button (cart icon centred in a round button) for item cards. */
  round?: boolean;
}

/**
 * Optimistic by design: the item appears in the local cart immediately. Price and stock are
 * re-validated by the API at checkout.
 */
export function AddToCartButton({
  product,
  productVariant: variant,
  quantity = 1,
  round = false,
  size,
  className,
  ...props
}: Props) {
  const add = useCartStore((s) => s.add);
  const [added, setAdded] = useState(false);
  const source = variant ?? product;
  const stock = source.inventory.quantity;
  const label = variant ? `${product.title} (${variant.name})` : product.title;
  const ariaLabel =
    stock <= 0
      ? `${label} is out of stock`
      : added
        ? `${label} added to cart`
        : `Add to cart: ${label}`;

  return (
    <Button
      aria-label={ariaLabel}
      title={round ? ariaLabel : undefined}
      size={round ? 'icon' : size}
      disabled={stock <= 0}
      className={cn(
        'relative whitespace-nowrap transition-all duration-200 active:scale-[0.97]',
        round && 'size-10 shrink-0 rounded-full p-0',
        added && 'bg-emerald-600 text-white hover:bg-emerald-700',
        className,
      )}
      onClick={() => {
        const result = add(
          {
            productId: product.id,
            ...(variant ? { variantId: variant.id } : {}),
            vendorId: product.vendorId,
            title: variant ? `${product.title} (${variant.name})` : product.title,
            slug: product.slug,
            ...(product.images[0] ? { imageUrl: product.images[0].url } : {}),
            unitPrice: source.price,
            maxQuantity: stock,
          },
          quantity,
        );
        if (result.capped) toast.info(`Only ${stock} available. We added the maximum.`);
        setAdded(true);
        window.setTimeout(() => setAdded(false), 1400);
      }}
      {...props}
    >
      {stock <= 0 ? (
        round ? (
          <ShoppingCart className="!size-5" aria-hidden="true" />
        ) : (
          'Out of stock'
        )
      ) : added ? (
        round ? (
          <Check className="animate-in zoom-in-50 !size-5 duration-200" aria-hidden="true" />
        ) : (
          <>
            <Check className="animate-in zoom-in-50 duration-200" aria-hidden="true" />
            Added!
          </>
        )
      ) : round ? (
        <ShoppingCart className="!size-5" aria-hidden="true" />
      ) : (
        <ShoppingCart aria-hidden="true" />
      )}
    </Button>
  );
}
