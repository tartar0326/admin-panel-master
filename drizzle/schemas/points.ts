import {
  integer,
  pgEnum,
  pgTable,
  timestamp,
  unique,
} from 'drizzle-orm/pg-core';
import { customers } from './schema';

import { sql } from 'drizzle-orm';
import { uuid } from 'drizzle-orm/pg-core';
import { country, snowflake } from './common';

// User Points Wallet Table
// Should be accounted for every point transaction
// and should use for the country-based point system
export const userPointsWallet = pgTable(
  'user_points_wallet',
  {
    id: snowflake('id').primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => customers.id),
    pointsBalance: integer('points_balance').notNull().default(0),
    country: country('country').notNull(),
    updatedAt: timestamp('updated_at', {
      withTimezone: true,
      mode: 'string',
    })
      .notNull()
      .defaultNow()
      .$onUpdate(() => sql`now()`),
  },
  (table) => [unique('user_country_idx').on(table.userId, table.country)],
);

/**
 * Enum representing the reasons for user points changes.
 */
export const UserPointsChangeReason = {
  /** Earning points from a purchase */
  PURCHASE: 'purchase',
  /** Reserving points for a pending order (before order is completed) */
  RESERVE: 'reserve',
  /** Releasing reserved points when an order is canceled */
  RELEASE: 'release',
  /** Redeeming points for payment */
  REDEEM: 'redeem',
  /** Earning points from promotional activities */
  PROMOTION: 'promotion',
  /** Manual adjustments by admin */
  ADJUSTMENT: 'adjustment',
  /** Points expired after a certain period */
  EXPIRE: 'expire',
} as const;
export type UserPointsChangeReason =
  (typeof UserPointsChangeReason)[keyof typeof UserPointsChangeReason];

export const userPointsChangeReason = pgEnum(
  'user_points_change_reason',
  UserPointsChangeReason,
);

export const userPointsLedger = pgTable('user_points_ledger', {
  id: snowflake('id').primaryKey(),
  userId: uuid('user_id')
    .notNull()
    .references(() => customers.id),
  pointsChange: integer('points_change').notNull(),
  reason: userPointsChangeReason('reason').notNull(),
  createdAt: timestamp('created_at', {
    withTimezone: true,
    mode: 'string',
  })
    .notNull()
    .defaultNow(),
});

export const UserPointsReservationStatus = {
  RESERVED: 'reserved',
  CONFIRMED: 'confirmed',
  CANCELLED: 'cancelled',
} as const;
export type UserPointsReservationStatus =
  (typeof UserPointsReservationStatus)[keyof typeof UserPointsReservationStatus];

export const userPointsReservationStatus = pgEnum(
  'user_points_reservation_status',
  UserPointsReservationStatus,
);

export const userPointsReservations = pgTable('user_points_reservations', {
  id: snowflake('id').primaryKey(),
  userId: uuid('user_id')
    .notNull()
    .references(() => customers.id),
  orderId: snowflake('order_id').notNull(),
  status: userPointsReservationStatus('status').notNull(),
  pointsReserved: integer('points_reserved').notNull(),
  createdAt: timestamp('created_at', {
    withTimezone: true,
    mode: 'string',
  })
    .notNull()
    .defaultNow(),
});
