import type { ID, ISODateString, Money, Timestamps } from './common';

export type PaymentStatus =
  'requires_payment_method' | 'processing' | 'succeeded' | 'failed' | 'refunded';

export interface Payment extends Timestamps {
  id: ID;
  orderId: ID;
  amount: Money;
  status: PaymentStatus;
  method: 'card' | 'bank_transfer';
  last4?: string;
  brand?: string;
  /** Mock Stripe PaymentIntent id. */
  providerReference: string;
}

export interface PaymentIntent {
  id: ID;
  clientSecret: string;
  amount: Money;
  status: PaymentStatus;
}

/**
 * Paystack payment lifecycle status as reported by the backend. The backend is
 * the source of truth; the frontend only renders this value.
 */
export type PaystackPaymentStatus = 'SUCCEEDED' | 'PENDING' | 'REVIEW_REQUIRED';

/** Response from `POST /orders/{orderId}/payment` (initialize a Paystack checkout). */
export interface InitializePaymentResponse {
  orderId: ID;
  reference: string;
  authorizationUrl: string;
  accessCode: string;
  /** Decimal string of integer minor units (e.g. "500000"). */
  amountMinor: string;
  currency: string;
  status: PaystackPaymentStatus;
  expiresAt: ISODateString;
}

/** Response from `POST /orders/{orderId}/payment/verify` and `GET /orders/{orderId}/payment`. */
export interface VerifyPaymentResponse {
  orderId: ID;
  reference: string;
  provider: string;
  status: PaystackPaymentStatus;
  /** Decimal string of integer minor units. */
  amountMinor: string;
  currency: string;
  paidAt: ISODateString | null;
  verifiedAt: ISODateString;
  reviewReason: string | null;
}

export interface Commission {
  id: ID;
  orderId: ID;
  vendorId: ID;
  rate: number;
  gross: Money;
  amount: Money;
  net: Money;
}

export type LedgerEntryType = 'sale' | 'commission' | 'refund' | 'payout' | 'adjustment';

export interface LedgerEntry {
  id: ID;
  vendorId: ID;
  type: LedgerEntryType;
  /** Positive = credit to vendor, negative = debit. */
  amount: Money;
  balanceAfter: Money;
  referenceId?: ID;
  description: string;
  createdAt: ISODateString;
}
