import type { Metadata } from 'next';

import { AuditTable } from '@/components/audit/audit-table';

export const metadata: Metadata = { title: 'Audit logs' };

export default function AuditLogsPage() {
  return <AuditTable />;
}
