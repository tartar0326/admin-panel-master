import { and, gte, isNull, lt, lte, or, sql } from 'drizzle-orm';
import { check, numeric, pgTable, text, timestamp } from 'drizzle-orm/pg-core';
import { snowflake } from './common';

export const marketFeePromotions = pgTable(
  'market_fee_promotions',
  {
    id: snowflake().primaryKey().notNull(),

    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),

    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),

    name: text().notNull(),
    description: text(),

    endDate: timestamp('end_date', {
      withTimezone: true,
      mode: 'string',
    }).notNull(),
    startDate: timestamp('start_date', {
      withTimezone: true,
      mode: 'string',
    }).notNull(),

    // target fee 0 ~ 100, platform fee without pg fee
    fee: numeric().notNull(),
  },
  (table) => [
    check(
      'market_fee_promotions_fee_check',
      and(gte(table.fee, sql`0`), lte(table.fee, sql`100`))!,
    ),
    check(
      'market_fee_promotions_date_check',
      // end_date is null or start_date < end_date
      or(isNull(table.endDate), lt(table.startDate, table.endDate))!,
    ),
  ],
);
