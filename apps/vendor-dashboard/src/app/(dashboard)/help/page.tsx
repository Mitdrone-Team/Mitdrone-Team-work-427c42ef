import { Button, Card, CardContent, CardHeader, CardTitle, PageHeader } from '@mitdrone/ui';
import { Mail, MessageCircle, ShieldCheck } from 'lucide-react';
import Link from 'next/link';

import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Help & Support' };

export default function HelpPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Help & Support"
        description="Get help with your Mitdrone vendor account."
      />
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Mail className="size-5" />
              Contact support
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-muted-foreground text-sm">
              Email the Mitdrone support team for help with your store, orders, or payments.
            </p>
            <Button asChild variant="outline">
              <a href="mailto:support@mitdrone.test?subject=Vendor%20dashboard%20support">
                <MessageCircle /> Email support
              </a>
            </Button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="size-5" />
              Verification help
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-muted-foreground text-sm">
              Continue or review your business verification information.
            </p>
            <Button asChild variant="outline">
              <Link href="/verification">Open Verification</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
