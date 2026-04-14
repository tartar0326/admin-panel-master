import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  check,
  foreignKey,
  index,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uuid,
  vector,
} from 'drizzle-orm/pg-core';

import { country, currency, embeddingType, language, snowflake } from './common';
import {
  categories,
  marketAddress,
  markets,
  shippingCompanies,
} from './schema';
import { ImageDto } from '@drizzle/dto/image.dto';
import { Country, Currency, Language } from '@drizzle/dto/common';

export const products = pgTable(
  'products',
  {
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    displayName: text('display_name').notNull(),
    thumbnailImage: jsonb('thumbnail_image').$type<ImageDto>().notNull(),
    images: jsonb().$type<ImageDto[]>().default([]).notNull(),
    isActive: boolean('is_active').default(false).notNull(),
    isPublished: boolean('is_published').default(false).notNull(),
    meta: jsonb().default({}).notNull(),
    discount: numeric('discount', { mode: 'number' })
      .default(sql`0`)
      .notNull(),
    country: country().default(Country.VN).notNull(),
    discountIsPercentage: boolean('discount_is_percentage')
      .default(true)
      .notNull(),
    displayPrice: numeric('display_price', { mode: 'number' })
      .default(10000)
      .notNull(),
    currency: currency().default(Currency.VND).notNull(),
    displayNameTranslations: jsonb('display_name_translations')
      .default([])
      .notNull(),
    searchVector: text('search_vector').default('').notNull(),
    productCode: text('product_code'),
    isDeleted: boolean('is_deleted').default(false).notNull(),
    marketId: snowflake('market_id').notNull(),
    id: snowflake().primaryKey().notNull(),
  },
  (table) => [
    index('idx_products_currency_published')
      .using(
        'btree',
        table.currency.asc().nullsLast().op('bool_ops'),
        table.isPublished.asc().nullsLast().op('bool_ops'),
        table.isActive.asc().nullsLast().op('bool_ops'),
      )
      .where(sql`((is_published = true) AND (is_active = true))`),
    index('idx_products_is_deleted').using(
      'btree',
      table.isDeleted.asc().nullsLast().op('bool_ops'),
    ),
    index('idx_products_is_published').using(
      'btree',
      table.isPublished.asc().nullsLast().op('bool_ops'),
    ),
    index('idx_products_is_active').using(
      'btree',
      table.isActive.asc().nullsLast().op('bool_ops'),
    ),
    index('idx_products_market_id').using(
      'btree',
      table.marketId.asc().nullsLast().op('int8_ops'),
    ),
    foreignKey({
      columns: [table.marketId],
      foreignColumns: [markets.id],
      name: 'products_market_id_fkey',
    }),

    check('products_discount_check', sql`discount >= 0`),
    check(
      'products_discount_range',
      sql`(NOT discount_is_percentage) OR (discount_is_percentage AND (discount >= 0) AND (discount < 100))`,
    ),
    check('products_display_price_check', sql`display_price > (0)::numeric`),
    check(
      'products_display_price_positive',
      sql`display_price >= (0)::numeric`,
    ),
  ],
);

export const productDescriptions = pgTable(
  'product_descriptions',
  {
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    language: language().default(Language.VI).notNull(),
    descriptionData: jsonb('description_data').notNull(),
    meta: jsonb().default({}).notNull(),
    matter: text().notNull(),
    manufacturingCompany: text('manufacturing_company').notNull(),
    manufacturingCountry: text('manufacturing_country').notNull(),
    warrantyOptions: text('warranty_options').notNull(),
    id: snowflake().primaryKey().notNull(),
    productId: snowflake('product_id').notNull(),
  },
  (table) => [
    index('product_descriptions_product_id_idx').using(
      'btree',
      table.productId.asc().nullsLast().op('int8_ops'),
    ),
    foreignKey({
      columns: [table.productId],
      foreignColumns: [products.id],
      name: 'product_descriptions_product_id_fkey',
    }),
  ],
);

export const productMeasurements = pgTable(
  'product_measurements',
  {
    tag: text().notNull(),
    value: numeric({ mode: 'number' }).notNull(),
    unit: text().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    position: bigint({ mode: 'number' }).notNull(),
    id: snowflake().primaryKey().notNull(),
    optionId: snowflake('option_id').notNull(),
    productId: snowflake('product_id').notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.optionId],
      foreignColumns: [productOptionValues.id],
      name: 'product_measurements_option_id_fkey',
    }),
    foreignKey({
      columns: [table.productId],
      foreignColumns: [products.id],
      name: 'product_measurements_product_id_fkey',
    }),
  ],
);

export const productOptionValues = pgTable(
  'product_option_values',
  {
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    value: text().notNull(),
    position: bigint({ mode: 'number' })
      .default(sql`0`)
      .notNull(),
    meta: jsonb().default({}).notNull(),
    id: snowflake().primaryKey().notNull(),
    optionId: snowflake('option_id').notNull(),
  },
  (table) => [
    index('product_option_values_option_id_idx').using(
      'btree',
      table.optionId.asc().nullsLast().op('int8_ops'),
    ),
    foreignKey({
      columns: [table.optionId],
      foreignColumns: [productOptions.id],
      name: 'product_option_values_option_id_fkey',
    }),
  ],
);

export const productOptions = pgTable(
  'product_options',
  {
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    type: text().default('size').notNull(),
    name: text().default('M').notNull(),
    position: bigint({ mode: 'number' })
      .default(sql`0`)
      .notNull(),
    id: snowflake().primaryKey().notNull(),
    productId: snowflake('product_id'),
  },
  (table) => [
    foreignKey({
      columns: [table.productId],
      foreignColumns: [products.id],
      name: 'product_options_product_id_fkey',
    }),
  ],
);

export const productPublications = pgTable(
  'product_publications',
  {
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    country: country().notNull(),
    isPublished: boolean('is_published').default(false).notNull(),
    id: snowflake().primaryKey().notNull(),
    productId: snowflake('product_id').notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.productId],
      foreignColumns: [products.id],
      name: 'product_publications_product_id_fkey',
    }),
  ],
);

export const productShippingInfo = pgTable(
  'product_shipping_info',
  {
    companyId: bigint('company_id', { mode: 'number' }).notNull(),
    cost: numeric({ mode: 'number' }).notNull(),
    returnCost: numeric('return_cost', { mode: 'number' }).notNull(),
    suburbExtraCost: numeric('suburb_extra_cost', { mode: 'number' })
      .default(0)
      .notNull(),
    freeAbove: numeric('free_above', { mode: 'number' }).notNull(),
    currency: currency().default(Currency.VND).notNull(),
    isInternational: boolean('is_international').default(false).notNull(),
    country: country().default(Country.VN).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    returnPolicy: text('return_policy').default('no_return').notNull(),
    shippingDays: text('shipping_days').notNull(),
    marketAddress: snowflake('market_address').notNull(),
    id: snowflake().primaryKey().notNull(),
    productId: snowflake('product_id').notNull(),
  },
  (table) => [
    index('product_shipping_info_company_id_idx').using(
      'btree',
      table.companyId.asc().nullsLast().op('int8_ops'),
    ),
    index('product_shipping_info_market_address_idx').using(
      'btree',
      table.marketAddress.asc().nullsLast().op('int8_ops'),
    ),
    index('product_shipping_info_product_id_idx').using(
      'btree',
      table.productId.asc().nullsLast().op('int8_ops'),
    ),
    foreignKey({
      columns: [table.companyId],
      foreignColumns: [shippingCompanies.id],
      name: 'product_shipping_info_company_id_fkey',
    }).onUpdate('cascade'),
    foreignKey({
      columns: [table.marketAddress],
      foreignColumns: [marketAddress.id],
      name: 'product_shipping_info_market_address_fkey',
    }),
    foreignKey({
      columns: [table.productId],
      foreignColumns: [products.id],
      name: 'product_shipping_info_product_id_fkey',
    }),
  ],
);

export const productTemp = pgTable(
  'product_temp',
  {
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    data: jsonb().default({}).notNull(),
    marketId: snowflake('market_id').notNull(),
    id: snowflake().primaryKey().notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.marketId],
      foreignColumns: [markets.id],
      name: 'product_temp_market_id_fkey',
    }),
  ],
);

export const productVariantOptions = pgTable(
  'product_variant_options',
  {
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    valueId: snowflake('value_id').notNull(),
    id: snowflake().primaryKey().notNull(),
    variantId: snowflake('variant_id').notNull(),
  },
  (table) => [
    index('product_variant_options_variant_id_idx').using(
      'btree',
      table.variantId.asc().nullsLast().op('int8_ops'),
    ),
    index('product_variant_options_value_id_idx').using(
      'btree',
      table.valueId.asc().nullsLast().op('int8_ops'),
    ),
    foreignKey({
      columns: [table.valueId],
      foreignColumns: [productOptionValues.id],
      name: 'product_variant_options_value_id_fkey',
    }),
    foreignKey({
      columns: [table.variantId],
      foreignColumns: [productVariants.id],
      name: 'product_variant_options_variant_id_fkey',
    }),
  ],
);

export const productVariants = pgTable(
  'product_variants',
  {
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    sku: text(),
    priceModifier: numeric('price_modifier', { mode: 'number' })
      .default(0)
      .notNull(),
    stock: bigint({ mode: 'number' })
      .default(sql`0`)
      .notNull(),
    isActive: boolean('is_active').default(false).notNull(),
    isPublished: boolean('is_published').default(false).notNull(),
    meta: jsonb().default({}).notNull(),
    id: snowflake().primaryKey().notNull(),
    productId: snowflake('product_id').notNull(),
  },
  (table) => [
    index('idx_product_variants_is_active').using(
      'btree',
      table.isActive.asc().nullsLast().op('bool_ops'),
    ),
    index('idx_product_variants_is_published').using(
      'btree',
      table.isPublished.asc().nullsLast().op('bool_ops'),
    ),
    index('idx_product_variants_product_id').using(
      'btree',
      table.productId.asc().nullsLast().op('int8_ops'),
    ),

    foreignKey({
      columns: [table.productId],
      foreignColumns: [products.id],
      name: 'product_variants_product_id_fkey',
    }),

    check('product_variants_stock_non_negative', sql`stock >= 0`),
  ],
);

export const productAnalytics = pgTable(
  'product_analytics',
  {
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    sessionId: uuid('session_id'),
    deviceId: text('device_id'),
    gender: text(),
    age: text(),
    event: text(),
    fromWhere: text('from_where'),
    query: text('query'),
    country: country(),
    id: snowflake().primaryKey().notNull(),
    variantId: snowflake('variant_id'),
    productId: snowflake('product_id'),
  },
  (table) => [
    index('product_analytics_product_id_idx').using('btree', table.productId),
    index('product_analytics_variant_id_idx').using('btree', table.variantId),

    foreignKey({
      columns: [table.variantId],
      foreignColumns: [productVariants.id],
      name: 'product_analytics_variant_id_fkey',
    }),
    foreignKey({
      columns: [table.productId],
      foreignColumns: [products.id],
      name: 'product_analytics_product_id_fkey',
    }),
  ],
);

export const productCategories = pgTable(
  'product_categories',
  {
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    categoryId: snowflake('category_id').notNull(),
    id: snowflake().primaryKey().notNull(),
    productId: snowflake('product_id').notNull(),
  },
  (table) => [
    index('product_categories_product_id_idx').using('btree', table.productId),
    index('product_categories_category_id_idx').using(
      'btree',
      table.categoryId,
    ),
    foreignKey({
      columns: [table.categoryId],
      foreignColumns: [categories.id],
      name: 'product_categories_category_id_fkey',
    }),
    foreignKey({
      columns: [table.productId],
      foreignColumns: [products.id],
      name: 'product_categories_product_id_fkey',
    }),
  ],
);

export const product_vectors = pgTable(
  'product_vectors',
  {
    id: snowflake().primaryKey().notNull(),
    productId: snowflake('product_id').notNull(),
    type: embeddingType('type').notNull(),
    textEmbeddings: vector('text_embeddings', { dimensions: 768 }),
    imageEmbeddings: vector('image_embeddings', { dimensions: 1408 }),
  },
  (table) => [
    index('product_vectors_product_id_idx').using('btree', table.productId),
    index('product_vectors_type_idx').using('btree', table.type),
    foreignKey({
      columns: [table.productId],
      foreignColumns: [products.id],
      name: 'product_vectors_product_id_fkey',
    }),
  ],
);
