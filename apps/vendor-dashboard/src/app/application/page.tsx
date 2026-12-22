'use client';

import { RequireAuth } from '@mitdrone/auth';

import { VendorApplication } from '@/components/onboarding/vendor-application';

export default function VendorApplicationPage() {
  return (
    <main className="container max-w-3xl py-10">
      <RequireAuth roles={['customer', 'vendor_owner']} fallback={<p>Loading your application…</p>}>
        <VendorApplication />
      </RequireAuth>
    </main>
  );
}
