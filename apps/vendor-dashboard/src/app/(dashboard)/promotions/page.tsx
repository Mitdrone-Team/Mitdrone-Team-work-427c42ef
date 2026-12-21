import { Button, Card, CardContent, CardHeader, CardTitle, PageHeader } from '@mitdrone/ui';
import { ArrowRight, Megaphone, Tag } from 'lucide-react';
import Link from 'next/link';

import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Promotions' };

export default function PromotionsPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Promotions" description="Promote your products and manage your offers." />
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Tag className="size-5" />
              Product discounts
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-muted-foreground text-sm">
              Set a sale price on a product to show buyers a discount. Your current listings and
              prices are managed in Products.
            </p>
            <Button asChild>
              <Link href="/products">
                Manage products <ArrowRight />
              </Link>
            </Button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Megaphone className="size-5" />
              Campaigns
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground text-sm">
              Marketplace campaign tools will appear here when campaigns are enabled for vendors.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
