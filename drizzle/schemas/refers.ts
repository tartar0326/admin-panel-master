import { sql } from 'drizzle-orm';
import { check, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { snowflake } from './common';

export const refers = pgTable('refers', {
  id: snowflake('id').primaryKey(),
  referrerUserId: uuid('referrer_user_id').notNull(),
  referredUserId: uuid('referred_user_id').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const referCodes = pgTable(
  'refer_codes',
  {
    id: snowflake('id').primaryKey(),
    // 10 char [A-Za-z0-9] code
    code: text('code').unique().notNull(),
    referrerUserId: uuid('referrer_user_id').notNull(),
    createdAt: timestamp('created_at', {
      mode: 'string',
    })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check('refer_codes_code_format', sql`${table.code} ~ '^[A-Za-z0-9]{10}$'`),
  ],
);
