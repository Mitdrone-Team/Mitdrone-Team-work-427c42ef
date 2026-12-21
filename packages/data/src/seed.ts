import { buildCategories, buildServiceCategories } from './catalog';
import {
  applyAggregates,
  buildDisputes,
  buildFinance,
  buildOffers,
  buildOrders,
  buildProducts,
  buildReviews,
  countCategoryProducts,
} from './commerce';
import {
  buildAuditLogs,
  buildContentPages,
  buildLive,
  buildNotifications,
  buildReferrals,
  buildServiceRequests,
  buildServices,
  buildSettings,
} from './extras';
import { buildKyc, buildManufacturers, buildUsers, buildVendors } from './people';
import { seedFaker } from './rng';

import type {
  AuditLog,
  Category,
  ContentPage,
  Customer,
  Dispute,
  LedgerEntry,
  LiveChatMessage,
  LiveSession,
  Manufacturer,
  Notification,
  Offer,
  Organization,
  Order,
  Payment,
  PlatformSettings,
  Payout,
  Product,
  ReferralSummary,
  Review,
  ServiceCategory,
  ServiceListing,
  ServiceQuote,
  ServiceRequest,
  User,
  Vendor,
  VendorBalance,
  VendorKYC,
} from '@mitdrone/types';

export interface Seed {
  users: User[];
  organizations: Organization[];
  vendors: Vendor[];
  kyc: VendorKYC[];
  manufacturers: Manufacturer[];
  categories: Category[];
  serviceCategories: ServiceCategory[];
  products: Product[];
  offers: Offer[];
  services: ServiceListing[];
  serviceRequests: ServiceRequest[];
  serviceQuotes: ServiceQuote[];
  orders: Order[];
  payments: Payment[];
  reviews: Review[];
  disputes: Dispute[];
  payouts: Payout[];
  ledger: LedgerEntry[];
  balances: VendorBalance[];
  liveSessions: LiveSession[];
  liveMessages: LiveChatMessage[];
  referrals: Record<string, ReferralSummary>;
  notifications: Notification[];
  contentPages: ContentPage[];
  settings: PlatformSettings;
  auditLogs: AuditLog[];
}

/** Builds a fresh, deterministic, internally consistent dataset. Safe to mutate. */
export function createSeed(): Seed {
  seedFaker();
  const categories = buildCategories();
  const serviceCategories = buildServiceCategories();
  const vendors = buildVendors();
  const manufacturers = buildManufacturers();
  const users = buildUsers(vendors);
  const customers = users.filter((u): u is Customer => u.role === 'customer');
  const products = buildProducts(vendors, manufacturers);
  const offers = buildOffers(vendors, products);
  const { orders, payments } = buildOrders(products, vendors, customers);
  const reviews = buildReviews(products, vendors, customers, orders);
  applyAggregates(products, vendors, manufacturers, reviews, orders);
  countCategoryProducts(categories, products);
  const { payouts, ledger, balances } = buildFinance(vendors, orders);
  const { requests, quotes } = buildServiceRequests();
  const { sessions, messages } = buildLive(products);

  return {
    users,
    organizations: vendors.map((v) => ({
      id: v.id,
      slug: v.slug,
      name: v.name,
      businessType: mapVendorTypeToBusinessType(v.type),
      status: mapVendorStatusToOrgStatus(v.status),
      description: v.description,
      email: v.email,
      phone: v.phone,
      website: v.website,
      city: v.city,
      state: v.state,
      country: v.country,
      verified: v.verified,
      rating: v.rating,
      reviewCount: v.reviewCount,
      productCount: v.productCount,
      commissionRate: v.commissionRate,
      ownerId: v.ownerId,
      shipping: v.shipping,
      returnPolicy: v.returnPolicy,
      bank: v.bank,
      kycStatus: v.kycStatus,
      createdAt: v.createdAt,
      updatedAt: v.updatedAt,
    })),
    vendors,
    kyc: buildKyc(vendors),
    manufacturers,
    categories,
    serviceCategories,
    products,
    offers,
    services: buildServices(vendors),
    serviceRequests: requests,
    serviceQuotes: quotes,
    orders,
    payments,
    reviews,
    disputes: buildDisputes(orders),
    payouts,
    ledger,
    balances,
    liveSessions: sessions,
    liveMessages: messages,
    referrals: buildReferrals(),
    notifications: buildNotifications(),
    contentPages: buildContentPages(),
    settings: buildSettings(),
    auditLogs: buildAuditLogs(),
  };
}

function mapVendorTypeToBusinessType(
  type: Vendor['type'],
): 'INDIVIDUAL_SELLER' | 'REGISTERED_COMPANY' | 'DISTRIBUTOR' | 'MANUFACTURER' {
  switch (type) {
    case 'individual_seller':
      return 'INDIVIDUAL_SELLER';
    case 'dealer':
    case 'importer':
      return 'DISTRIBUTOR';
    case 'manufacturer':
      return 'MANUFACTURER';
    case 'service_provider':
      return 'REGISTERED_COMPANY';
    case 'renter':
      return 'DISTRIBUTOR';
    default:
      return 'INDIVIDUAL_SELLER';
  }
}

function mapVendorStatusToOrgStatus(
  status: Vendor['status'],
): 'DRAFT' | 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED' | 'SUSPENDED' {
  switch (status) {
    case 'draft':
      return 'DRAFT';
    case 'pending_review':
      return 'PENDING_REVIEW';
    case 'approved':
      return 'APPROVED';
    case 'rejected':
      return 'REJECTED';
    case 'suspended':
      return 'SUSPENDED';
    default:
      return 'PENDING_REVIEW';
  }
}
