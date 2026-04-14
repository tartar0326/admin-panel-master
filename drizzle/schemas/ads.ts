import {
  bigint,
  boolean,
  date,
  decimal,
  foreignKey,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { snowflake } from './common';
import { markets } from './schema';

export const adCampaignStrategy = pgEnum('ad_campaign_strategy', [
  'ai_auto_optimization',
]);

export const adCampaignStatus = pgEnum('ad_campaign_status', [
  'scheduled',
  'active',
  'paused',
  'completed',
]);

export const adTransactionType = pgEnum('ad_transaction_type', [
  'charge',
  'spend',
  'refund',
  'bonus',
  'adjustment',
]);

export const adPaymentProvider = pgEnum('ad_payment_provider', [
  'tosspayments',
]);

export const adPaymentMethod = pgEnum('ad_payment_method', [
  'card',
  'bank_transfer',
  'wallet',
]);

export const adPaymentStatus = pgEnum('ad_payment_status', [
  'pending',
  'completed',
  'failed',
  'cancelled',
]);

export const adEventType = pgEnum('ad_event_type', [
  'impression',
  'click',
  'favorite',
  'cart_add',
  'market_follow',
]);

export const adDeviceType = pgEnum('ad_device_type', [
  'mobile',
  'tablet',
  'desktop',
]);

export const adCampaigns = pgTable(
  'ad_campaigns',
  {
    id: snowflake().primaryKey(),
    marketId: snowflake('market_id').notNull(),
    name: varchar({ length: 255 }).notNull(),
    strategy: adCampaignStrategy().default('ai_auto_optimization'),
    targetCountry: varchar('target_country', { length: 2 }).notNull(),
    startDate: date('start_date').notNull(),
    endDate: date('end_date'),
    dailyBudget: decimal('daily_budget', { precision: 15, scale: 2 }),
    isActive: boolean('is_active').default(true),
    status: adCampaignStatus().default('scheduled'),
    totalImpressions: bigint('total_impressions', { mode: 'number' }).default(
      0,
    ),
    totalClicks: bigint('total_clicks', { mode: 'number' }).default(0),
    totalCreditSpent: decimal('total_credit_spent', {
      precision: 15,
      scale: 2,
    }).default('0'),
    totalRevenue: decimal('total_revenue', { precision: 15, scale: 2 }).default(
      '0',
    ),
    totalFavorites: integer('total_favorites').default(0),
    totalCartAdds: integer('total_cart_adds').default(0),
    totalMarketFollows: integer('total_market_follows').default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (table) => [
    index('ad_campaigns_market_id_idx').on(table.marketId),
    index('ad_campaigns_status_idx').on(table.status),
    index('ad_campaigns_target_country_idx').on(table.targetCountry),
    foreignKey({
      columns: [table.marketId],
      foreignColumns: [markets.id],
      name: 'ad_campaigns_market_id_fkey',
    }),
  ],
);

export const adCampaignProducts = pgTable(
  'ad_campaign_products',
  {
    id: snowflake().primaryKey(),
    campaignId: snowflake('campaign_id').notNull(),
    productId: snowflake('product_id').notNull(),
    isActive: boolean('is_active').default(true),
    impressions: bigint({ mode: 'number' }).default(0),
    clicks: bigint({ mode: 'number' }).default(0),
    creditSpent: decimal('credit_spent', { precision: 15, scale: 2 }).default(
      '0',
    ),
    revenue: decimal({ precision: 15, scale: 2 }).default('0'),
    favorites: integer().default(0),
    cartAdds: integer('cart_adds').default(0),
    addedAt: timestamp('added_at', { withTimezone: true }).defaultNow(),
    removedAt: timestamp('removed_at', { withTimezone: true }),
  },
  (table) => [
    foreignKey({
      columns: [table.campaignId],
      foreignColumns: [adCampaigns.id],
      name: 'ad_campaign_products_campaign_id_fkey',
    }).onDelete('cascade'),
    unique('ad_campaign_products_campaign_product_unique').on(
      table.campaignId,
      table.productId,
    ),
    index('ad_campaign_products_campaign_id_idx').on(table.campaignId),
    index('ad_campaign_products_product_id_idx').on(table.productId),
  ],
);

export const adCredits = pgTable(
  'ad_credits',
  {
    id: snowflake().primaryKey(),
    marketId: snowflake('market_id').notNull(),
    balance: decimal({ precision: 15, scale: 2 }).notNull().default('0'),
    totalCharged: decimal('total_charged', { precision: 15, scale: 2 }).default(
      '0',
    ),
    totalSpent: decimal('total_spent', { precision: 15, scale: 2 }).default(
      '0',
    ),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  },
  (table) => [
    unique('ad_credits_market_id_unique').on(table.marketId),
    foreignKey({
      columns: [table.marketId],
      foreignColumns: [markets.id],
      name: 'ad_credits_market_id_fkey',
    }),
  ],
);

export const adCreditTransactions = pgTable(
  'ad_credit_transactions',
  {
    id: snowflake().primaryKey(),
    marketId: snowflake('market_id').notNull(),
    type: adTransactionType().notNull(),
    amount: decimal({ precision: 15, scale: 2 }).notNull(),
    balanceBefore: decimal('balance_before', {
      precision: 15,
      scale: 2,
    }).notNull(),
    balanceAfter: decimal('balance_after', {
      precision: 15,
      scale: 2,
    }).notNull(),
    referenceType: varchar('reference_type', { length: 50 }),
    referenceId: snowflake('reference_id'),
    description: text(),
    metadata: text(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  },
  (table) => [
    index('ad_credit_transactions_market_id_idx').on(table.marketId),
    index('ad_credit_transactions_type_idx').on(table.type),
    index('ad_credit_transactions_created_at_idx').on(table.createdAt),
    foreignKey({
      columns: [table.marketId],
      foreignColumns: [markets.id],
      name: 'ad_credit_transactions_market_id_fkey',
    }),
  ],
);

export const adPayments = pgTable(
  'ad_payments',
  {
    id: snowflake().primaryKey(),
    marketId: snowflake('market_id').notNull(),
    transactionId: snowflake('transaction_id').notNull(),
    provider: adPaymentProvider().default('tosspayments'),
    providerPaymentId: varchar('provider_payment_id', { length: 255 }),
    amount: decimal({ precision: 15, scale: 2 }).notNull(),
    currency: varchar({ length: 3 }).notNull(),
    creditAmount: decimal('credit_amount', {
      precision: 15,
      scale: 2,
    }).notNull(),
    bonusCredit: decimal('bonus_credit', { precision: 15, scale: 2 }).default(
      '0',
    ),
    paymentMethod: adPaymentMethod('payment_method').notNull(),
    paymentStatus: adPaymentStatus('payment_status').default('pending'),
    cardLast4: varchar('card_last4', { length: 4 }),
    cardType: varchar('card_type', { length: 50 }),
    paidAt: timestamp('paid_at', { withTimezone: true }),
    failedAt: timestamp('failed_at', { withTimezone: true }),
    failureReason: text('failure_reason'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.transactionId],
      foreignColumns: [adCreditTransactions.id],
      name: 'ad_payments_transaction_id_fkey',
    }),
    index('ad_payments_market_status_idx').on(
      table.marketId,
      table.paymentStatus,
    ),
  ],
);

export const adEvents = pgTable(
  'ad_events',
  {
    id: snowflake(),
    campaignId: snowflake('campaign_id').notNull(),
    productId: snowflake('product_id').notNull(),
    eventType: adEventType('event_type').notNull(),
    userId: uuid('user_id'),
    sessionId: varchar('session_id', { length: 255 }),
    ipAddress: varchar('ip_address', { length: 45 }),
    userAgent: text('user_agent'),
    referrer: text(),
    deviceType: adDeviceType('device_type'),
    creditCost: decimal('credit_cost', { precision: 10, scale: 4 }).default(
      '0',
    ),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.campaignId],
      foreignColumns: [adCampaigns.id],
      name: 'ad_events_campaign_id_fkey',
    }),
    index('ad_events_campaign_created_idx').on(
      table.campaignId,
      table.createdAt,
    ),
    index('ad_events_product_created_idx').on(table.productId, table.createdAt),
  ],
);

export const adConversions = pgTable(
  'ad_conversions',
  {
    id: snowflake().primaryKey(),
    campaignId: snowflake('campaign_id').notNull(),
    productId: snowflake('product_id').notNull(),
    orderId: snowflake('order_id').notNull(),
    orderItemId: snowflake('order_item_id'),
    clickEventId: snowflake('click_event_id'),
    quantity: integer().notNull(),
    itemPrice: decimal('item_price', { precision: 15, scale: 2 }).notNull(),
    totalAmount: decimal('total_amount', { precision: 15, scale: 2 }).notNull(),
    commissionRate: decimal('commission_rate', { precision: 5, scale: 2 }),
    revenue: decimal({ precision: 15, scale: 2 }).notNull(),
    isRefunded: boolean('is_refunded').default(false),
    refundedAt: timestamp('refunded_at', { withTimezone: true }),
    convertedAt: timestamp('converted_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.campaignId],
      foreignColumns: [adCampaigns.id],
      name: 'ad_conversions_campaign_id_fkey',
    }),
    index('ad_conversions_campaign_converted_idx').on(
      table.campaignId,
      table.convertedAt,
    ),
  ],
);

export const adDailyStats = pgTable(
  'ad_daily_stats',
  {
    id: snowflake().primaryKey(),
    date: date().notNull(),
    campaignId: snowflake('campaign_id').notNull(),
    productId: snowflake('product_id'),
    impressions: bigint({ mode: 'number' }).default(0),
    clicks: bigint({ mode: 'number' }).default(0),
    favorites: integer().default(0),
    cartAdds: integer('cart_adds').default(0),
    marketFollows: integer('market_follows').default(0),
    conversions: integer().default(0),
    revenue: decimal({ precision: 15, scale: 2 }).default('0'),
    creditSpent: decimal('credit_spent', { precision: 15, scale: 2 }).default(
      '0',
    ),
    ctr: decimal({ precision: 5, scale: 2 }).default('0'),
    cpc: decimal({ precision: 10, scale: 2 }).default('0'),
    roas: decimal({ precision: 10, scale: 2 }).default('0'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.campaignId],
      foreignColumns: [adCampaigns.id],
      name: 'ad_daily_stats_campaign_id_fkey',
    }).onDelete('cascade'),
    unique('ad_daily_stats_date_campaign_product_unique').on(
      table.date,
      table.campaignId,
      table.productId,
    ),
    index('ad_daily_stats_date_idx').on(table.date),
    index('ad_daily_stats_campaign_id_idx').on(table.campaignId),
  ],
);

export const adBudgetUsage = pgTable(
  'ad_budget_usage',
  {
    id: snowflake().primaryKey(),
    campaignId: snowflake('campaign_id').notNull(),
    date: date().notNull(),
    dailyBudget: decimal('daily_budget', { precision: 15, scale: 2 }),
    spent: decimal({ precision: 15, scale: 2 }).default('0'),
    remaining: decimal({ precision: 15, scale: 2 }).default('0'),
    isExhausted: boolean('is_exhausted').default(false),
    exhaustedAt: timestamp('exhausted_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.campaignId],
      foreignColumns: [adCampaigns.id],
      name: 'ad_budget_usage_campaign_id_fkey',
    }).onDelete('cascade'),
    unique('ad_budget_usage_campaign_date_unique').on(
      table.campaignId,
      table.date,
    ),
  ],
);

export type AdCampaign = typeof adCampaigns.$inferSelect;
export type NewAdCampaign = typeof adCampaigns.$inferInsert;
export type AdCampaignProduct = typeof adCampaignProducts.$inferSelect;
export type AdCredit = typeof adCredits.$inferSelect;
export type AdCreditTransaction = typeof adCreditTransactions.$inferSelect;
export type AdDailyStat = typeof adDailyStats.$inferSelect;
