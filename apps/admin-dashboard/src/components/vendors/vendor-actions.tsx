'use client';

import {
  getErrorMessage,
  useApproveVendor,
  useBackendOrgReviewDecision,
  useBackendOrgSuspend,
  useRejectVendor,
  useSuspendVendor,
} from '@mitdrone/sdk';
import { ConfirmDialog, ReasonDialog, toast } from '@mitdrone/ui';
import { useState } from 'react';

import type { Vendor } from '@mitdrone/types';

export type VendorAction = 'approve' | 'reject' | 'suspend';
export type ReviewTarget = Pick<Vendor, 'id' | 'name'> & { version?: number };
/** Which actions make sense for a vendor in each state. Mirrors the API rules. */
export const availableActions = (v: Pick<Vendor, 'status'>): VendorAction[] =>
  v.status === 'approved'
    ? ['suspend']
    : v.status === 'suspended'
      ? ['approve']
      : v.status === 'rejected'
        ? ['approve']
        : v.status === 'pending_review'
          ? ['approve', 'reject']
          : [];

/** One place for the approve / reject / suspend dialogs, used by the list, bulk actions and detail page. */
export function useVendorActions(useBackend = false) {
  const approve = useApproveVendor();
  const reject = useRejectVendor();
  const suspend = useSuspendVendor();
  const backendReview = useBackendOrgReviewDecision();
  const backendSuspend = useBackendOrgSuspend();
  const [target, setTarget] = useState<{
    action: VendorAction;
    vendor: ReviewTarget;
  }>();
  const close = () => setTarget(undefined);
  const fail = (e: unknown) => toast.error(getErrorMessage(e));

  async function perform(action: VendorAction, vendor: ReviewTarget, reason = '') {
    if (useBackend) {
      if (vendor.version === undefined)
        throw new Error('Reload the application to get its current version.');
      const fields = { expectedVersion: vendor.version, reason };
      if (action === 'suspend') return backendSuspend.mutateAsync({ id: vendor.id, body: fields });
      return backendReview.mutateAsync({
        id: vendor.id,
        body: { ...fields, decision: action === 'approve' ? 'APPROVE' : 'REJECT' },
      });
    }
    if (action === 'approve') return approve.mutateAsync(vendor.id);
    return (action === 'reject' ? reject : suspend).mutateAsync({ id: vendor.id, reason });
  }
  async function confirm(reason?: string) {
    if (!target) return;
    try {
      await perform(target.action, target.vendor, reason);
      toast.success(
        `${target.vendor.name} ${{ approve: 'approved', reject: 'rejected', suspend: 'suspended' }[target.action]}`,
      );
    } catch (error) {
      fail(error);
    }
  }

  const approval = {
    open: target?.action === 'approve',
    onOpenChange: (open: boolean) => !open && close(),
    title: `Approve ${target?.vendor.name ?? 'vendor'}?`,
    description: 'The organization will be verified. The decision is recorded in the audit log.',
    confirmLabel: 'Approve vendor',
    onConfirm: confirm,
  };
  const dialogs = (
    <>
      {useBackend ? <ReasonDialog {...approval} /> : <ConfirmDialog {...approval} />}
      <ReasonDialog
        open={target?.action === 'reject'}
        onOpenChange={(open) => !open && close()}
        title={`Reject ${target?.vendor.name ?? 'vendor'}?`}
        description="The applicant can respond to the reason and resubmit."
        confirmLabel="Reject vendor"
        destructive
        onConfirm={confirm}
      />
      <ReasonDialog
        open={target?.action === 'suspend'}
        onOpenChange={(open) => !open && close()}
        title={`Suspend ${target?.vendor.name ?? 'vendor'}?`}
        description="Their listings are hidden. Record why for the audit log."
        confirmLabel="Suspend vendor"
        destructive
        onConfirm={confirm}
      />
    </>
  );
  return {
    request: (action: VendorAction, vendor: ReviewTarget) => setTarget({ action, vendor }),
    dialogs,
    approve: (vendor: ReviewTarget, reason?: string) => perform('approve', vendor, reason),
  };
}

export const ACTION_LABELS: Record<VendorAction, string> = {
  approve: 'Approve',
  reject: 'Reject',
  suspend: 'Suspend',
};
