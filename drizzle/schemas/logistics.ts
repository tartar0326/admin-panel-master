import {
  foreignKey,
  pgTable,
  text,
  timestamp,
  unique,
} from 'drizzle-orm/pg-core';
import { snowflake } from './common';
import { markets } from './schema';

export const marketLogisticsAgreements = pgTable(
  'market_logistics_agreements',
  {
    id: snowflake().primaryKey().notNull(),
    marketId: snowflake('market_id').notNull(),
    // 국제 물류 이용 동의
    logisticsAgreedAt: timestamp('logistics_agreed_at', {
      withTimezone: true,
      mode: 'string',
    }),
    // 결제수단 등록 정보
    billingKeyId: text('billing_key_id'),
    maskedCardInfo: text('masked_card_info'),
    cardRegisteredAt: timestamp('card_registered_at', {
      withTimezone: true,
      mode: 'string',
    }),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.marketId],
      foreignColumns: [markets.id],
      name: 'market_logistics_agreements_market_id_fkey',
    }),
    unique('market_logistics_agreements_market_id_key').on(table.marketId),
  ],
);
