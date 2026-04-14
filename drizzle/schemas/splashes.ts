import { and, gt, isNotNull, isNull, or } from 'drizzle-orm';
import { boolean, check, jsonb, pgTable, timestamp } from 'drizzle-orm/pg-core';
import { country, snowflake } from './common';
import { ImageDto } from '@drizzle/dto/image.dto';

export const splashes = pgTable(
  'splashes',
  {
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    fromDate: timestamp('from_date', { withTimezone: true, mode: 'string' }),
    toDate: timestamp('to_date', { withTimezone: true, mode: 'string' }),
    image: jsonb().$type<ImageDto>().notNull(),
    isActive: boolean('is_active').default(false).notNull(),
    country: country(),
    id: snowflake().primaryKey().notNull(),
  },
  (table) => [
    check(
      'splashes_date_check',
      or(
        or(isNull(table.fromDate), isNull(table.toDate)),
        and(
          isNotNull(table.fromDate),
          isNotNull(table.toDate),
          gt(table.toDate, table.fromDate),
        ),
      )!,
    ),
  ],
);
