 
import { sql } from "drizzle-orm";
import {
  bigint,
  bigserial,
  boolean,
  check,
  date,
  doublePrecision,
  foreignKey,
  index,
  integer,
  json,
  jsonb,
  numeric,
  pgEnum,
  pgPolicy,
  pgTable,
  pgView,
  serial,
  smallint,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import {
  appRole,
  authSchema,
  country,
  currency,
  language,
  privateSchema,
  snowflake,
} from "./common";

import { userPointsLedger } from "./points";
import { products, productVariants } from "./products";
import { Language, Currency, Country } from "@drizzle/dto/common";
import { ImageDto, ReviewImageDto } from "@drizzle/dto/image.dto";

export const marketStatus = pgEnum("market_status", ["pending_verification", "verified"]);

export const orderStatus = pgEnum("order_status", ["pending", "confirmed", "ended"]);

export const orderProductStatus = pgEnum("order_product_status", [
  "pending",
  "confirmed",
  "preparing",
  "shipped",
  "delivered",
  "cancel_requested",
  "cancelled",
  "completed",
  "return_requested",
  "returned",
  "partially_refunded",
  "refunded",
  "refund_requested",
]);
export const paymentGateway = pgEnum("payment_gateway", ["megapay", "inicis", "toss"]);
export const paymentStatus = pgEnum("payment_status", [
  "pending",
  "paid",
  "failed",
  "cancelled",
  "partially_refunded",
  "refunded",
]);
export const platforms = pgEnum("platforms", ["ios", "android"]);
export const refundRequestStatus = pgEnum("refund_request_status", [
  "requested",
  "auto_approved",
  "approved",
  "rejected",
  "canceled",
]);
export const refundRequestType = pgEnum("refund_request_type", [
  "immediate_cancel",
  "cancel_before_shipment",
  "cancel_after_shipment",
]);
export const refundStatus = pgEnum("refund_status", [
  "pending",
  "processing",
  "succeeded",
  "failed",
]);
export const reviewReportReason = pgEnum("review_report_reason", [
  "spam",
  "abusive",
  "false_info",
  "other",
]);
export const roundingMode = pgEnum("rounding_mode", ["round", "floor", "ceil"]);
export const shippingStatus = pgEnum("shipping_status", [
  "pending",
  "departed_from_seller",
  "arrived_in_dep_storage",
  "departed_to_arr_storage",
  "arrived_in_arr_storage",
  "departed_to_customer",
  "handed_to_customer",
  "returned",
  "lost",
]);

export const schemaMigrationsInAuth = authSchema.table("schema_migrations", {
  version: varchar({ length: 255 }).notNull(),
});

export const auditLogEntriesInAuth = authSchema.table(
  "audit_log_entries",
  {
    instanceId: uuid("instance_id"),
    id: uuid().notNull(),
    payload: json(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" }),
  },
  (table) => [
    index("audit_logs_instance_id_idx").using(
      "btree",
      table.instanceId.asc().nullsLast().op("uuid_ops")
    ),
  ]
);

export const users = authSchema.table(
  "users",
  {
    instanceId: uuid("instance_id"),
    id: uuid().notNull(),
    aud: varchar({ length: 255 }),
    role: varchar({ length: 255 }),
    email: varchar({ length: 255 }),
    encryptedPassword: varchar("encrypted_password", { length: 255 }),
    confirmedAt: timestamp("confirmed_at", {
      withTimezone: true,
      mode: "string",
    }),
    invitedAt: timestamp("invited_at", { withTimezone: true, mode: "string" }),
    confirmationToken: varchar("confirmation_token", { length: 255 }),
    confirmationSentAt: timestamp("confirmation_sent_at", {
      withTimezone: true,
      mode: "string",
    }),
    recoveryToken: varchar("recovery_token", { length: 255 }),
    recoverySentAt: timestamp("recovery_sent_at", {
      withTimezone: true,
      mode: "string",
    }),
    emailChangeTokenNew: varchar("email_change_token_new", { length: 255 }),
    emailChangeTokenCurrent: varchar("email_change_token_current", {
      length: 255,
    }),
    emailChange: varchar("email_change", { length: 255 }),
    emailChangeSentAt: timestamp("email_change_sent_at", {
      withTimezone: true,
      mode: "string",
    }),
    lastSignInAt: timestamp("last_sign_in_at", {
      withTimezone: true,
      mode: "string",
    }),
    rawAppMetaData: jsonb("raw_app_meta_data").$type<Record<string, unknown>>(),
    rawUserMetaData: jsonb("raw_user_meta_data").$type<Record<string, unknown>>(),
    isSuperAdmin: boolean("is_super_admin"),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" }),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" }),
  },
  (table) => [
    index("users_instance_id_email_idx").using(
      "btree",
      table.instanceId.asc().nullsLast().op("text_ops"),
      table.email.asc().nullsLast().op("text_ops")
    ),
    index("users_instance_id_idx").using(
      "btree",
      table.instanceId.asc().nullsLast().op("uuid_ops")
    ),
  ]
);

export const refreshTokensInAuth = authSchema.table(
  "refresh_tokens",
  {
    instanceId: uuid("instance_id"),
    id: bigserial({ mode: "bigint" }).notNull(),
    token: varchar({ length: 255 }),
    userId: varchar("user_id", { length: 255 }),
    revoked: boolean(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" }),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" }),
  },
  (table) => [
    index("refresh_tokens_instance_id_idx").using(
      "btree",
      table.instanceId.asc().nullsLast().op("uuid_ops")
    ),
    index("refresh_tokens_instance_id_user_id_idx").using(
      "btree",
      table.instanceId.asc().nullsLast().op("text_ops"),
      table.userId.asc().nullsLast().op("text_ops")
    ),
    index("refresh_tokens_token_idx").using("btree", table.token.asc().nullsLast().op("text_ops")),
  ]
);

export const instancesInAuth = authSchema.table("instances", {
  id: uuid().notNull(),
  uuid: uuid(),
  rawBaseConfig: text("raw_base_config"),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" }),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" }),
});

export const adCreditPayments = pgTable(
  "ad_credit_payments",
  {
    method: text().notNull(),
    status: text().notNull(),
    credits: integer().notNull(),
    amount: numeric({ mode: "number", precision: 17, scale: 2 }).notNull(),
    currency: currency().notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "string",
    }).defaultNow(),
    confirmedAt: timestamp("confirmed_at", {
      withTimezone: true,
      mode: "string",
    }),
    pgTransactionId: text("pg_transaction_id"),
    id: snowflake().primaryKey().notNull(),
    marketId: snowflake("market_id").notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.marketId],
      foreignColumns: [markets.id],
      name: "ad_credit_payments_market_id_fkey",
    }),
    check(
      "ad_credit_payments_method_check",
      sql`method = ANY (ARRAY['paypal'::text, 'inicis'::text, 'manual'::text])`
    ),
    check(
      "ad_credit_payments_status_check",
      sql`status = ANY (ARRAY['pending'::text, 'success'::text, 'failed'::text, 'cancelled'::text])`
    ),
  ]
);

export const banners = pgTable(
  "banners",
  {
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    fromDate: timestamp("from_date", { withTimezone: true, mode: "string" }),
    toDate: timestamp("to_date", { withTimezone: true, mode: "string" }),
    href: text(),
    position: integer(),
    translations: jsonb().$type<Record<Language, { title?: string; altText?: string }>>(),
    image: jsonb().$type<ImageDto>().notNull(),
    isActive: boolean("is_active").default(false).notNull(),
    country: country(),
    id: snowflake().primaryKey().notNull(),
  },
  (table) => [
    pgPolicy("Admin, Manager: bypass", {
      as: "permissive",
      for: "all",
      to: ["authenticated"],
      using: sql`(( SELECT role() AS role) = ANY (ARRAY['admin'::text, 'manager'::text]))`,
    }),
    pgPolicy("All: can view banner", {
      as: "permissive",
      for: "select",
      to: ["public"],
    }),
  ]
);

export const bundles = pgTable(
  "bundles",
  {
    id: uuid().primaryKey().notNull(),
    platform: platforms().notNull(),
    targetAppVersion: text("target_app_version"),
    shouldForceUpdate: boolean("should_force_update").notNull(),
    enabled: boolean().notNull(),
    fileHash: text("file_hash").notNull(),
    gitCommitHash: text("git_commit_hash"),
    message: text(),
    channel: text().default("production").notNull(),
    fingerprintHash: text("fingerprint_hash"),
    metadata: jsonb().default({}),
    storageUri: text("storage_uri").notNull(),
  },
  (table) => [
    index("bundles_channel_idx").using("btree", table.channel.asc().nullsLast().op("text_ops")),
    index("bundles_fingerprint_hash_idx").using(
      "btree",
      table.fingerprintHash.asc().nullsLast().op("text_ops")
    ),
    index("bundles_target_app_version_idx").using(
      "btree",
      table.targetAppVersion.asc().nullsLast().op("text_ops")
    ),
    pgPolicy("Admin, Manager: bypass", {
      as: "permissive",
      for: "all",
      to: ["authenticated"],
      using: sql`(( SELECT role() AS role) = ANY (ARRAY['admin'::text, 'manager'::text]))`,
    }),
    pgPolicy("Allow all to read bundles", {
      as: "permissive",
      for: "select",
      to: ["public"],
    }),
    check(
      "check_version_or_fingerprint",
      sql`(target_app_version IS NOT NULL) OR (fingerprint_hash IS NOT NULL)`
    ),
  ]
);

export const campaign = pgTable("campaign", {
  id: bigint({ mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" }).defaultNow().notNull(),
  name: text().notNull(),
});

export const cartItems = pgTable(
  "cart_items",
  {
    customerId: uuid("customer_id").notNull(),
    quantity: bigint({ mode: "number" })
      .default(sql`'1'`)
      .notNull(),
    addons: jsonb().default([]).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    id: snowflake().primaryKey().notNull(),
    productVariantId: snowflake("product_variant_id").notNull(),
  },
  (table) => [
    index("cart_items_customer_id_idx").using(
      "btree",
      table.customerId.asc().nullsLast().op("uuid_ops")
    ),
    foreignKey({
      columns: [table.customerId],
      foreignColumns: [customers.id],
      name: "cart_items_customer_id_fkey",
    })
      .onUpdate("cascade")
      .onDelete("cascade"),
    foreignKey({
      columns: [table.productVariantId],
      foreignColumns: [productVariants.id],
      name: "cart_items_product_variant_id_fkey",
    }),
    pgPolicy("Allow user to access their own cart", {
      as: "permissive",
      for: "all",
      to: ["public"],
      using: sql`(( SELECT auth.uid() AS uid) = customer_id)`,
    }),
  ]
);

export const categories = pgTable(
  "categories",
  {
    tag: text().notNull(),
    level: integer().default(0).notNull(),
    sortOrder: integer("sort_order").default(0).notNull(),
    isActive: boolean("is_active").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    id: snowflake().primaryKey().notNull(),
    parent: snowflake(),
  },
  (table) => [
    index("categories_sort_order_idx").using(
      "btree",
      table.sortOrder.asc().nullsLast().op("int4_ops")
    ),
    foreignKey({
      columns: [table.parent],
      foreignColumns: [table.id],
      name: "categories_parent_fkey",
    }),
    unique("categories_tag_key").on(table.tag),
    pgPolicy("Allow all to read categories", {
      as: "permissive",
      for: "select",
      to: ["public"],
      using: sql`true`,
    }),
    pgPolicy("Admin, Manager: bypass", {
      as: "permissive",
      for: "all",
      to: ["authenticated"],
    }),
  ]
);

export const countryCurrencies = pgTable(
  "country_currencies",
  {
    country: country().notNull(),
    currency: currency().notNull(),
    id: snowflake().primaryKey().notNull(),
  },
  (table) => [unique("country_currencies_country_currency_key").on(table.country, table.currency)]
);

export const couponAnalytics = pgTable(
  "coupon_analytics",
  {
    event: text().notNull(),
    timestamp: timestamp({ withTimezone: true, mode: "string" }).defaultNow().notNull(),
    deviceId: text("device_id"),
    id: snowflake().primaryKey().notNull(),
    couponId: snowflake("coupon_id").notNull(),
    marketId: snowflake("market_id"),
    productId: snowflake("product_id"),
  },
  (table) => [
    index("coupon_analytics_device_id_idx").using(
      "btree",
      table.deviceId.asc().nullsLast().op("text_ops")
    ),
    index("idx_coupon_analytics_event").using(
      "btree",
      table.event.asc().nullsLast().op("text_ops"),
      table.timestamp.asc().nullsLast().op("text_ops")
    ),
    foreignKey({
      columns: [table.couponId],
      foreignColumns: [coupons.id],
      name: "coupon_analytics_coupon_id_fkey",
    }),
    foreignKey({
      columns: [table.marketId],
      foreignColumns: [markets.id],
      name: "coupon_analytics_market_id_fkey",
    }),
    foreignKey({
      columns: [table.productId],
      foreignColumns: [products.id],
      name: "coupon_analytics_product_id_fkey",
    }),
    pgPolicy("Only admins and coupon issuers can view analytics", {
      as: "permissive",
      for: "select",
      to: ["public"],
      using: sql`((( SELECT role() AS role) = ANY (ARRAY['admin'::text, 'manager'::text])) OR (coupon_id IN ( SELECT coupons.id
   FROM coupons
  WHERE (coupons.issued_by_market_id IN ( SELECT ms.market_id
           FROM market_sellers ms
          WHERE (ms.seller_id = ( SELECT auth.uid() AS uid)))))))`,
    }),
    pgPolicy("this analytics must be inserted by adminSupabase", {
      as: "permissive",
      for: "insert",
      to: ["public"],
    }),
    check(
      "coupon_analytics_event_check",
      sql`event = ANY (ARRAY['downloaded'::text, 'used'::text, 'expired'::text, 'applied'::text, 'created'::text])`
    ),
  ]
);

export const couponsDownloads = pgTable(
  "coupons_downloads",
  {
    customerId: uuid("customer_id").notNull(),
    downloadedAt: timestamp("downloaded_at", {
      withTimezone: true,
      mode: "string",
    }).defaultNow(),
    usedAt: timestamp("used_at", { withTimezone: true, mode: "string" }),
    startDate: timestamp("start_date", { withTimezone: true, mode: "string" }),
    endDate: timestamp("end_date", { withTimezone: true, mode: "string" }),
    dlCodeId: snowflake("dl_code_id"),
    couponId: snowflake("coupon_id").notNull(),
    id: snowflake().primaryKey().notNull(),
  },
  (table) => [
    index("idx_coupons_downloads_customer").using(
      "btree",
      table.customerId.asc().nullsLast().op("uuid_ops")
    ),
    foreignKey({
      columns: [table.customerId],
      foreignColumns: [customers.id],
      name: "coupons_downloads_customer_id_fkey",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.dlCodeId],
      foreignColumns: [couponDownloadCodes.id],
      name: "coupons_downloads_dl_code_id_fkey",
    }),
    foreignKey({
      columns: [table.couponId],
      foreignColumns: [coupons.id],
      name: "coupons_downloads_coupon_id_fkey",
    }),
    pgPolicy("Admin, Manager: bypass", {
      as: "permissive",
      for: "all",
      to: ["authenticated"],
      using: sql`( SELECT (( SELECT role() AS role) = ANY (ARRAY['admin'::text, 'manager'::text])))`,
    }),
    pgPolicy("Users can download coupons for themselves", {
      as: "permissive",
      for: "insert",
      to: ["public"],
    }),
    pgPolicy("Users can view their own coupon downloads", {
      as: "permissive",
      for: "select",
      to: ["public"],
    }),
  ]
);

export const currencyRoundingRule = pgTable(
  "currency_rounding_rule",
  {
    targetCurrency: currency("target_currency").notNull(),
    mode: roundingMode().default("floor").notNull(),
    precision: smallint()
      .default(sql`0`)
      .notNull(),
    id: snowflake().primaryKey().notNull(),
  },
  (table) => [
    unique("currency_rounding_rule_target_currency_key").on(table.targetCurrency),
    pgPolicy("All: can view currency_rounding_rule", {
      as: "permissive",
      for: "select",
      to: ["public"],
      using: sql`true`,
    }),
  ]
);

export const customerAddress = pgTable(
  "customer_address",
  {
    displayName: text("display_name").notNull(),
    customerId: uuid("customer_id").notNull(),
    address: text().notNull(),
    detailedAddress: text("detailed_address").notNull(),
    country: country().notNull(),
    vnInternalMappingId: bigint("vn_internal_mapping_id", {
      mode: "number",
    }),
    zipCode: text("zip_code"),
    isDefault: boolean("is_default").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    phone: text().notNull(),
    recipient: text().notNull(),
    id: snowflake().primaryKey().notNull(),
  },
  (table) => [
    index("customer_address_customer_id_idx").using(
      "btree",
      table.customerId.asc().nullsLast().op("uuid_ops")
    ),
    index("customer_address_vn_internal_mapping_id_idx").using(
      "btree",
      table.vnInternalMappingId.asc().nullsLast().op("int8_ops")
    ),
    foreignKey({
      columns: [table.customerId],
      foreignColumns: [customers.id],
      name: "customer_address_customer_id_fkey",
    })
      .onUpdate("cascade")
      .onDelete("cascade"),
    foreignKey({
      columns: [table.vnInternalMappingId],
      foreignColumns: [vnAddressMapping.id],
      name: "customer_address_vn_internal_mapping_id_fkey",
    }).onUpdate("cascade"),
    pgPolicy("customer: can access,modify their own addresses", {
      as: "permissive",
      for: "all",
      to: ["public"],
      using: sql`((( SELECT role() AS role) = 'customer'::text) AND (( SELECT auth.uid() AS uid) = customer_id))`,
    }),
  ]
);

export const customers = pgTable(
  "customers",
  {
    id: uuid().primaryKey().notNull(),
    profileImage: jsonb("profile_image").$type<ImageDto>().notNull(),
    description: text(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    displayName: text("display_name").default("").notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.id],
      foreignColumns: [users.id],
      name: "customers_id_fkey",
    })
      .onUpdate("cascade")
      .onDelete("cascade"),
    pgPolicy("Allow customer to read their own profile", {
      as: "permissive",
      for: "select",
      to: ["authenticated"],
      using: sql`(( SELECT auth.uid() AS uid) = id)`,
    }),
    pgPolicy("Allow user to update their own profile", {
      as: "permissive",
      for: "update",
      to: ["public"],
    }),
  ]
);

export const globalExchangeRates = pgTable(
  "global_exchange_rates",
  {
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    fromCurrency: currency("from_currency").notNull(),
    toCurrency: currency("to_currency").notNull(),
    rate: numeric({ mode: "number" }).notNull(),
    id: snowflake().primaryKey().notNull(),
  },
  (table) => [
    unique("global_exchange_rates_from_currency_to_currency_key").on(
      table.fromCurrency,
      table.toCurrency
    ),
    pgPolicy("All: can view global_exchange_rates", {
      as: "permissive",
      for: "select",
      to: ["public"],
      using: sql`true`,
    }),
  ]
);

export const inquiryStatus = pgEnum("inquiry_status", [
  "PENDING",
  "IN_PROGRESS",
  "RESOLVED",
  "CLOSED",
]);

export const inquiry = pgTable(
  "inquiry",
  {
    id: snowflake().primaryKey().notNull(),
    title: text().notNull(),
    description: text(),
    customerId: uuid("customer_id"),
    marketId: snowflake("market_id"),
    status: inquiryStatus().default("PENDING").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.customerId],
      foreignColumns: [customers.id],
      name: "inquiry_customer_id_fkey",
    })
      .onUpdate("cascade")
      .onDelete("set null"),
    foreignKey({
      columns: [table.marketId],
      foreignColumns: [markets.id],
      name: "inquiry_market_id_fkey",
    }),
  ]
);

export const inquiryMessages = pgTable(
  "inquiry_messages",
  {
    id: snowflake().primaryKey().notNull(),
    inquiryId: snowflake("inquiry_id").notNull(),
    senderId: text("sender_id").notNull(), // Can be customerId (UUID) or marketId (snowflake)
    content: text(),
    images: jsonb().$type<ImageDto[]>(),
    isCustomer: boolean("is_customer").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.inquiryId],
      foreignColumns: [inquiry.id],
      name: "inquiry_messages_inquiry_id_fkey",
    })
      .onUpdate("cascade")
      .onDelete("cascade"),
    check(
      "inquiry_messages_content_or_images_check",
      sql`(content IS NOT NULL) OR (images IS NOT NULL)`
    ),
  ]
);

export const inquiryMessageReads = pgTable(
  "inquiry_message_reads",
  {
    id: snowflake().primaryKey().notNull(),
    messageId: snowflake("message_id").notNull(),
    readerId: text("reader_id").notNull(),
    readAt: timestamp("read_at", { withTimezone: true, mode: "string" }).defaultNow().notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.messageId],
      foreignColumns: [inquiryMessages.id],
      name: "inquiry_message_reads_message_id_fkey",
    })
      .onUpdate("cascade")
      .onDelete("cascade"),
    index("idx_inquiry_message_reads_message").using("btree", table.messageId.asc().nullsLast()),
    index("idx_inquiry_message_reads_reader").using("btree", table.readerId),
  ]
);

export const marketAdCreditLogs = pgTable(
  "market_ad_credit_logs",
  {
    type: text().notNull(),
    amount: integer().notNull(),
    reason: text(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    id: snowflake().primaryKey().notNull(),
    marketId: snowflake("market_id").notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.marketId],
      foreignColumns: [markets.id],
      name: "market_ad_credit_logs_market_id_fkey",
    }),
    pgPolicy("마켓에 속한 셀러만 크레딧 로그 조회 가능", {
      as: "permissive",
      for: "select",
      to: ["authenticated"],
      using: sql`(( SELECT private.is_market_owner(market_ad_credit_logs.market_id) AS is_market_owner) AND (( SELECT m.status
   FROM markets m
  WHERE (m.id = m.id)) = 'verified'::market_status))`,
    }),
    check(
      "market_ad_credit_logs_type_check",
      sql`type = ANY (ARRAY['charge'::text, 'spend'::text])`
    ),
  ]
);

export const marketAdCredits = pgTable(
  "market_ad_credits",
  {
    creditBalance: integer("credit_balance").default(0).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    marketId: snowflake("market_id").notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.marketId],
      foreignColumns: [markets.id],
      name: "market_ad_credits_market_id_fkey",
    }),
    pgPolicy("마켓에 속한 셀러만 크레딧 확인 가능", {
      as: "permissive",
      for: "select",
      to: ["authenticated"],
      using: sql`(( SELECT private.is_market_owner(market_ad_credits.market_id) AS is_market_owner) AND (( SELECT m.status
   FROM markets m
  WHERE (m.id = m.id)) = 'verified'::market_status))`,
    }),
  ]
);

export const marketAddress = pgTable(
  "market_address",
  {
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    displayName: text("display_name").notNull(),
    address: text().notNull(),
    detailedAddress: text("detailed_address").notNull(),
    zipCode: text("zip_code"),
    vnInternalMappingId: bigint("vn_internal_mapping_id", {
      mode: "number",
    }),
    id: snowflake().primaryKey().notNull(),
    marketId: snowflake("market_id"),
  },
  (table) => [
    index("market_address_vn_internal_mapping_id_idx").using(
      "btree",
      table.vnInternalMappingId.asc().nullsLast().op("int8_ops")
    ),
    foreignKey({
      columns: [table.vnInternalMappingId],
      foreignColumns: [vnAddressMapping.id],
      name: "market_address_vn_internal_mapping_id_fkey",
    }).onUpdate("cascade"),
    foreignKey({
      columns: [table.marketId],
      foreignColumns: [markets.id],
      name: "market_address_market_id_fkey",
    }),
    pgPolicy("Seller: can access,modify their own market's address", {
      as: "permissive",
      for: "all",
      to: ["authenticated"],
      using: sql`((( SELECT role() AS role) = 'seller'::text) AND ( SELECT private.is_market_owner(market_address.market_id) AS is_market_owner))`,
    }),
  ]
);

export const marketBankAccounts = pgTable(
  "market_bank_accounts",
  {
    country: country().notNull(),
    currency: currency().notNull(),
    bankName: text("bank_name").notNull(),
    bankCode: text("bank_code"),
    accountNumber: text("account_number").notNull(),
    accountHolderName: text("account_holder_name").notNull(),
    verificationStatus: text("verification_status").default("pending"),
    isActive: boolean("is_active").default(true),
    notes: text(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    isPrimary: boolean("is_primary").default(false).notNull(),
    id: snowflake().primaryKey().notNull(),
    marketId: snowflake("market_id").notNull(),
  },
  (table) => [
    index("idx_bank_accounts_country_currency").using(
      "btree",
      table.country.asc().nullsLast().op("enum_ops"),
      table.currency.asc().nullsLast().op("enum_ops")
    ),
    foreignKey({
      columns: [table.marketId],
      foreignColumns: [markets.id],
      name: "bank_accounts_market_id_fkey",
    }),
    pgPolicy("Seller: can view their own bank accoun", {
      as: "permissive",
      for: "select",
      to: ["public"],
      using: sql`( SELECT private.is_market_owner(market_bank_accounts.market_id) AS is_market_owner)`,
    }),
    check(
      "bank_accounts_verification_status_check",
      sql`verification_status = ANY (ARRAY['pending'::text, 'verified'::text, 'failed'::text])`
    ),
    check("check_account_holder_name_not_empty", sql`length(account_holder_name) > 0`),
    check("check_account_number_not_empty", sql`length(account_number) > 0`),
  ]
);

export const marketBusinessInfo = pgTable(
  "market_business_info",
  {
    representativeName: text("representative_name").notNull(),
    email: text().notNull(),
    address: text().notNull(),
    detailedAddress: text("detailed_address").notNull(),
    zipCode: text("zip_code"),
    taxCode: text("tax_code").notNull(),
    taxType: text("tax_type").notNull(),
    ecommerceCode: text("ecommerce_code"),
    businessType: text("business_type").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    businessName: text("business_name").notNull(),
    phone: text().notNull(),
    id: snowflake().primaryKey().notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.id],
      foreignColumns: [markets.id],
      name: "market_business_info_id_fkey",
    })
      .onUpdate("cascade")
      .onDelete("cascade"),
    pgPolicy("Admin, Manager: bypass", {
      as: "permissive",
      for: "all",
      to: ["authenticated"],
      using: sql`(( SELECT role() AS role) = ANY (ARRAY['admin'::text, 'manager'::text]))`,
    }),
    pgPolicy("All: can read market_business_info", {
      as: "permissive",
      for: "select",
      to: ["public"],
    }),
  ]
);

export const marketCategories = pgTable(
  "market_categories",
  {
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    tag: text().notNull(),
    id: snowflake().primaryKey().notNull(),
  },
  (table) => [
    unique("market_categories_name_id_key").on(table.tag),
    pgPolicy("Admin, Manager: bypass", {
      as: "permissive",
      for: "all",
      to: ["authenticated"],
      using: sql`(( SELECT role() AS role) = ANY (ARRAY['admin'::text, 'manager'::text]))`,
    }),
    pgPolicy("모든 사람 마켓 카테고리 조회 가능", {
      as: "permissive",
      for: "select",
      to: ["public"],
    }),
  ]
);

export const marketFollowers = pgTable(
  "market_followers",
  {
    customerId: uuid("customer_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    id: snowflake().primaryKey().notNull(),
    marketId: snowflake("market_id").notNull(),
  },
  (table) => [
    index("idx_market_followers_created_at").using(
      "btree",
      table.createdAt.asc().nullsLast().op("timestamptz_ops")
    ),
    index("idx_market_followers_customer_id").using(
      "btree",
      table.customerId.asc().nullsLast().op("uuid_ops")
    ),
    foreignKey({
      columns: [table.customerId],
      foreignColumns: [customers.id],
      name: "market_followers_customer_id_fkey",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.marketId],
      foreignColumns: [markets.id],
      name: "market_followers_market_id_fkey",
    }),
    pgPolicy("market_followers_delete_policy", {
      as: "permissive",
      for: "delete",
      to: ["public"],
      using: sql`((( SELECT role() AS role) = 'customer'::text) AND (( SELECT auth.uid() AS uid) = customer_id))`,
    }),
    pgPolicy("market_followers_insert_policy", {
      as: "permissive",
      for: "insert",
      to: ["public"],
    }),
    pgPolicy("market_followers_select_policy", {
      as: "permissive",
      for: "select",
      to: ["public"],
    }),
  ]
);

export const marketInquiryInfo = pgTable(
  "market_inquiry_info",
  {
    email: text().notNull(),
    phone: text().notNull(),
    snsIds: jsonb("sns_ids").default({}).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    id: snowflake().primaryKey().notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.id],
      foreignColumns: [markets.id],
      name: "market_inquiry_info_id_fkey",
    })
      .onUpdate("cascade")
      .onDelete("cascade"),
    pgPolicy("Everyone can read market's inquiry_info", {
      as: "permissive",
      for: "select",
      to: ["public"],
      using: sql`true`,
    }),
    pgPolicy("Seller: can insert inquiry info", {
      as: "permissive",
      for: "insert",
      to: ["public"],
    }),
    pgPolicy("Seller: can insert own market's inquiry_info", {
      as: "permissive",
      for: "all",
      to: ["authenticated"],
    }),
    pgPolicy("Seller: can modify inquiry info", {
      as: "permissive",
      for: "update",
      to: ["public"],
    }),
  ]
);

export const marketNames = pgTable(
  "market_names",
  {
    name: text().notNull(),
    language: language().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    id: snowflake().primaryKey().notNull(),
    marketId: snowflake("market_id").notNull(),
  },
  (table) => [
    index("idx_market_names_market_id").using(
      "btree",
      table.marketId.asc().nullsLast().op("int8_ops")
    ),
    foreignKey({
      columns: [table.marketId],
      foreignColumns: [markets.id],
      name: "market_names_market_id_fkey",
    }),
    unique("market_names_country_name_key").on(table.name, table.language),
    pgPolicy("Allow all to view market names", {
      as: "permissive",
      for: "select",
      to: ["public"],
      using: sql`true`,
    }),
    pgPolicy("Seller: can manage their market_names", {
      as: "permissive",
      for: "all",
      to: ["authenticated"],
    }),
  ]
);

export const marketPublications = pgTable(
  "market_publications",
  {
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    targetCountry: country("target_country").notNull(),
    isPublished: boolean("is_published").default(false).notNull(),
    id: snowflake().primaryKey().notNull(),
    marketId: snowflake("market_id").notNull(),
  },
  (table) => [
    index("idx_market_publications_market_id").using(
      "btree",
      table.marketId.asc().nullsLast().op("int8_ops")
    ),
    foreignKey({
      columns: [table.marketId],
      foreignColumns: [markets.id],
      name: "market_publications_market_id_fkey",
    }),
    pgPolicy("Verified 상태여야 마켓의 공개 여부 변경 가능", {
      as: "permissive",
      for: "update",
      to: ["public"],
      using: sql`( SELECT (private.is_market_owner(market_publications.market_id) AND ( SELECT (( SELECT m.status
                   FROM markets m
                  WHERE (m.id = market_publications.market_id)) = 'verified'::market_status))))`,
    }),
  ]
);

export const marketSellers = pgTable(
  "market_sellers",
  {
    sellerId: uuid("seller_id").notNull(),
    assignedBy: uuid("assigned_by"),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    id: snowflake().primaryKey().notNull(),
    marketId: snowflake("market_id").notNull(),
  },
  (table) => [
    index("idx_market_sellers_assigned").using(
      "btree",
      table.assignedBy.asc().nullsLast().op("uuid_ops")
    ),
    index("idx_market_sellers_seller").using(
      "btree",
      table.sellerId.asc().nullsLast().op("uuid_ops")
    ),
    foreignKey({
      columns: [table.assignedBy],
      foreignColumns: [profiles.id],
      name: "market_sellers_assigned_by_fkey",
    }).onDelete("set null"),
    foreignKey({
      columns: [table.sellerId],
      foreignColumns: [sellers.id],
      name: "market_sellers_seller_id_fkey",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.marketId],
      foreignColumns: [markets.id],
      name: "market_sellers_market_id_fkey",
    }),
    pgPolicy("마켓 소유주 조회 가능", {
      as: "permissive",
      for: "select",
      to: ["authenticated"],
      using: sql`(( SELECT auth.uid() AS uid) = seller_id)`,
    }),
  ]
);

export const marketSettlements = pgTable(
  "market_settlements",
  {
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    accountNumber: text("account_number").notNull(),
    accountHolder: text("account_holder").notNull(),
    bankId: bigint("bank_id", { mode: "number" }),
    currency: currency().default(Currency.VND).notNull(),
    minimumPayoutAmount: numeric("minimum_payout_amount", {
      mode: "number",
      precision: 15,
      scale: 2,
    }).default(10000),
    payoutSchedule: text("payout_schedule").default("bi_monthly"),
    fxMarkupRate: numeric("fx_markup_rate", {
      mode: "number",
      precision: 5,
      scale: 2,
    }).default(0),
    useCustomExchangeRate: boolean("use_custom_exchange_rate").default(false),
    status: text().default("active"),
    verificationStatus: text("verification_status").default("pending"),
    verifiedAt: timestamp("verified_at", {
      withTimezone: true,
      mode: "string",
    }),
    verifiedBy: uuid("verified_by"),
    notes: text(),
    marketId: snowflake("market_id").notNull(),
  },
  (table) => [
    index("idx_market_settlements_bank_id").using(
      "btree",
      table.bankId.asc().nullsLast().op("int8_ops")
    ),
    index("idx_market_settlements_status").using(
      "btree",
      table.status.asc().nullsLast().op("text_ops")
    ),
    index("idx_market_settlements_verification").using(
      "btree",
      table.verificationStatus.asc().nullsLast().op("text_ops")
    ),
    index("market_settlements_verified_by_idx").using(
      "btree",
      table.verifiedBy.asc().nullsLast().op("uuid_ops")
    ),
    foreignKey({
      columns: [table.bankId],
      foreignColumns: [settlementBanks.id],
      name: "market_settlements_bank_id_fkey",
    }).onDelete("set null"),
    foreignKey({
      columns: [table.verifiedBy],
      foreignColumns: [users.id],
      name: "market_settlements_verified_by_fkey",
    }),
    foreignKey({
      columns: [table.marketId],
      foreignColumns: [markets.id],
      name: "market_settlements_market_id_fkey",
    }),
    pgPolicy("마켓에 속한 셀러 정산정보 조회", {
      as: "permissive",
      for: "select",
      to: ["public"],
      using: sql`(( SELECT private.is_market_owner(market_settlements.market_id) AS is_market_owner) AND (( SELECT m.status
   FROM markets m
  WHERE (m.id = m.id)) = 'verified'::market_status))`,
    }),
    check(
      "check_market_settlements_account_not_empty",
      sql`(length(account_number) > 0) AND (length(account_holder) > 0)`
    ),
    check("check_market_settlements_amounts", sql`minimum_payout_amount > (0)::numeric`),
    check(
      "check_market_settlements_fx_rate",
      sql`(fx_markup_rate >= (0)::numeric) AND (fx_markup_rate <= (50)::numeric)`
    ),
    check(
      "market_settlements_payout_schedule_check",
      sql`payout_schedule = ANY (ARRAY['weekly'::text, 'bi_monthly'::text, 'monthly'::text])`
    ),
    check(
      "market_settlements_status_check",
      sql`status = ANY (ARRAY['active'::text, 'suspended'::text, 'pending_verification'::text])`
    ),
    check(
      "market_settlements_verification_status_check",
      sql`verification_status = ANY (ARRAY['pending'::text, 'verified'::text, 'failed'::text])`
    ),
  ]
);

export const marketVerificationRequests = pgTable(
  "market_verification_requests",
  {
    requestedBy: uuid("requested_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    status: text().default("'writing").notNull(),
    rejectReason: text("reject_reason"),
    reviewedBy: text("reviewed_by"),
    settlementBank: bigint("settlement_bank", { mode: "number" }),
    settlementBankAccountNumber: text("settlement_bank_account_number"),
    settlementBankAccountHolder: text("settlement_bank_account_holder"),
    businessRepresentativeName: text("business_representative_name"),
    businessName: text("business_name"),
    businessTaxType: text("business_tax_type"),
    businessTaxCode: text("business_tax_code"),
    businessEcommerceCode: text("business_ecommerce_code"),
    businessAddress: jsonb("business_address").default({}),
    businessEmail: text("business_email"),
    marketTag: text("market_tag"),
    marketInquiryEmail: text("market_inquiry_email"),
    marketInquiryPhone: text("market_inquiry_phone"),
    sns: jsonb(),
    sellerRealname: text("seller_realname"),
    sellerEmail: text("seller_email"),
    sellerPhone: text("seller_phone"),
    shippingCompanyId: bigint("shipping_company_id", { mode: "number" }),
    shippingFee: numeric("shipping_fee", { mode: "number" }),
    shippingReturnFee: numeric("shipping_return_fee", { mode: "number" }),
    files: jsonb().default([]),
    businessType: text("business_type"),
    marketName: text("market_name"),
    marketStyles: text("market_styles").array().notNull(),
    marketTargetAge: text("market_target_age").array(),
    country: country().notNull(),
    id: snowflake().primaryKey().notNull(),
    marketId: snowflake("market_id"),
    type: text().notNull(),
  },
  (table) => [
    index("market_verification_requests_requested_by_idx").using(
      "btree",
      table.requestedBy.asc().nullsLast().op("uuid_ops")
    ),
    index("market_verification_requests_settlement_bank_idx").using(
      "btree",
      table.settlementBank.asc().nullsLast().op("int8_ops")
    ),
    index("market_verification_requests_shipping_company_id_idx").using(
      "btree",
      table.shippingCompanyId.asc().nullsLast().op("int8_ops")
    ),
    foreignKey({
      columns: [table.requestedBy],
      foreignColumns: [sellers.id],
      name: "market_verification_request_requested_by_fkey",
    }).onUpdate("cascade"),
    foreignKey({
      columns: [table.settlementBank],
      foreignColumns: [settlementBanks.id],
      name: "market_verification_request_settlement_bank_fkey",
    }).onUpdate("cascade"),
    foreignKey({
      columns: [table.shippingCompanyId],
      foreignColumns: [shippingCompanies.id],
      name: "market_verification_requests_shipping_company_id_fkey",
    }),
    foreignKey({
      columns: [table.marketId],
      foreignColumns: [markets.id],
      name: "market_verification_request_market_id_fkey",
    }),
    pgPolicy("셀러: 마켓 입점 폼 제출 가능", {
      as: "permissive",
      for: "insert",
      to: ["authenticated"],
      withCheck: sql`((( SELECT role() AS role) = 'seller'::text) AND ((status = 'writing'::text) OR (status = 'pending'::text)))`,
    }),
    pgPolicy("셀러: 입점 폼 작성 완료 설정 가능", {
      as: "permissive",
      for: "update",
      to: ["public"],
    }),
    pgPolicy("제출한 사람이 조회 가능", {
      as: "permissive",
      for: "select",
      to: ["authenticated"],
    }),
  ]
);

export const MarketType = {
  FASINON_INDIVIDUAL: "fashion_individual",
  FASHION_BRAND: "fashion_brand",
  BEAUTY_BRAND: "beauty_brand",
} as const;
export type MarketType = (typeof MarketType)[keyof typeof MarketType];

export const marketType = pgEnum("market_type", MarketType);

export const markets = pgTable(
  "markets",
  {
    tag: text().notNull(),
    enName: text("en_name"),
    logo: jsonb().$type<ImageDto>().notNull(),
    banner: jsonb().$type<ImageDto>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    country: country().default(Country.VN).notNull(),
    status: marketStatus().default("pending_verification").notNull(),
    address: jsonb(),
    isActive: boolean("is_active").default(false).notNull(),
    searchVector: text("search_vector"),
    descriptions: jsonb().default({}).notNull(),
    id: snowflake().primaryKey().notNull(),
    categories: snowflake().array(),
    type: marketType().notNull(),
  },
  (table) => [
    index("pgroonga_markets_search_vector_idx").using(
      "pgroonga",
      table.searchVector.asc().nullsLast().op("pgroonga_text_full_text_search_ops_v2")
    ),
    unique("markets_tag_key").on(table.tag),
    unique("markets_en_name_key").on(table.enName),
    pgPolicy("Allow all to view market if it is published", {
      as: "permissive",
      for: "select",
      to: ["public"],
      using: sql`((status = 'verified'::market_status) AND is_active)`,
    }),
    pgPolicy("Seller: can manage their own market", {
      as: "permissive",
      for: "update",
      to: ["public"],
    }),
  ]
);

export const marketsExchangeRates = pgTable(
  "markets_exchange_rates",
  {
    toCurrency: currency("to_currency").notNull(),
    rate: numeric({ mode: "number" }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    fromCurrency: currency("from_currency").notNull(),
    marketId: snowflake("market_id").notNull(),
  },
  (table) => [
    index("idx_markets_exchange_rates_currency").using(
      "btree",
      table.toCurrency.asc().nullsLast().op("enum_ops")
    ),
    foreignKey({
      columns: [table.marketId],
      foreignColumns: [markets.id],
      name: "markets_exchange_rates_market_id_fkey",
    }),
    pgPolicy("Seller: can manage their markets' exchange rate", {
      as: "permissive",
      for: "all",
      to: ["authenticated"],
      using: sql`( SELECT private.is_market_owner(markets_exchange_rates.market_id) AS is_market_owner)`,
    }),
    pgPolicy("모든 사람 마켓 적용 환율 조회 가능", {
      as: "permissive",
      for: "select",
      to: ["public"],
    }),
    check("markets_exchange_rates_rate_check", sql`rate > (0)::numeric`),
  ]
);

export const orderProducts = pgTable(
  "order_products",
  {
    quantity: integer().notNull(),
    price: numeric({ mode: "number" }).notNull(),
    currency: currency().default(Currency.VND).notNull(),
    optionSnapshot: jsonb("option_snapshot").default({}).notNull(),
    productSnapshot: jsonb("product_snapshot").default({}).notNull(),
    coupon: jsonb(),
    discountAmount: integer("discount_amount").default(0),
    notes: text(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    buyerCountry: country("buyer_country").default(Country.VN).notNull(),
    sellerCountry: country("seller_country").default(Country.VN).notNull(),
    isCrossBorder: boolean("is_cross_border").generatedAlwaysAs(
      sql`(buyer_country <> seller_country)`
    ),
    settlementRoute: text("settlement_route"),
    settlementStatus: text("settlement_status").default("pending"),
    couponDiscountAmount: numeric("coupon_discount_amount", {
      mode: "number",
    }).default(0),
    appliedCouponSnapshot: jsonb("applied_coupon_snapshot"),
    status: orderProductStatus().default("pending").notNull(),
    couponId: snowflake("coupon_id"),
    marketId: snowflake("market_id"),
    id: snowflake().primaryKey().notNull(),
    orderId: snowflake("order_id").notNull(),
    variantId: snowflake("variant_id").notNull(),
    productId: snowflake("product_id").notNull(),
  },
  (table) => [
    index("idx_order_products_countries").using(
      "btree",
      table.buyerCountry.asc().nullsLast().op("enum_ops"),
      table.sellerCountry.asc().nullsLast().op("enum_ops")
    ),
    index("idx_order_products_cross_border").using(
      "btree",
      table.isCrossBorder.asc().nullsLast().op("bool_ops")
    ),
    index("idx_order_products_route").using(
      "btree",
      table.settlementRoute.asc().nullsLast().op("text_ops")
    ),
    index("idx_order_products_settlement_status").using(
      "btree",
      table.settlementStatus.asc().nullsLast().op("text_ops")
    ),
    foreignKey({
      columns: [table.couponId],
      foreignColumns: [coupons.id],
      name: "order_products_coupon_id_fkey",
    }),
    foreignKey({
      columns: [table.marketId],
      foreignColumns: [markets.id],
      name: "order_products_market_id_fkey",
    }),
    foreignKey({
      columns: [table.orderId],
      foreignColumns: [orders.id],
      name: "order_products_order_id_fkey",
    }),
    foreignKey({
      columns: [table.variantId],
      foreignColumns: [productVariants.id],
      name: "order_products_variant_id_fkey",
    }),
    foreignKey({
      columns: [table.productId],
      foreignColumns: [products.id],
      name: "order_products_product_id_fkey",
    }),
    pgPolicy("Admin, Manager: bypass", {
      as: "permissive",
      for: "all",
      to: ["authenticated"],
      using: sql`(( SELECT role() AS role) = ANY (ARRAY['manager'::text, 'admin'::text]))`,
    }),
    check("order_products_discount_amount_check", sql`discount_amount >= 0`),
    check("order_products_price_check", sql`price >= (0)::numeric`),
    check("order_products_quantity_check", sql`quantity > 0`),
    check(
      "order_products_settlement_status_check",
      sql`settlement_status = ANY (ARRAY['pending'::text, 'ready'::text, 'processing'::text, 'completed'::text, 'failed'::text])`
    ),
  ]
);

export const orderShippingEvents = pgTable(
  "order_shipping_events",
  {
    status: shippingStatus(),
    timestamp: timestamp({ withTimezone: true, mode: "string" }).defaultNow().notNull(),
    description: text(),
    trackingCode: text("tracking_code"),
    createdBy: uuid("created_by"),
    eventType: text("event_type").default("INFO").notNull(),
    eventDescription: text("event_description"),
    id: snowflake().primaryKey().notNull(),
    orderShippingStatusId: snowflake("order_shipping_status_id").notNull(),
  },
  (table) => [
    index("order_shipping_events_created_by_idx").using(
      "btree",
      table.createdBy.asc().nullsLast().op("uuid_ops")
    ),
    foreignKey({
      columns: [table.createdBy],
      foreignColumns: [profiles.id],
      name: "order_shipping_events_created_by_fkey",
    }).onDelete("set null"),
    foreignKey({
      columns: [table.orderShippingStatusId],
      foreignColumns: [orderShippingStatus.id],
      name: "order_shipping_events_order_shipping_status_id_fkey",
    }),
    pgPolicy("Admin, Manager: bypass", {
      as: "permissive",
      for: "all",
      to: ["authenticated"],
      using: sql`(( SELECT role() AS role) = ANY (ARRAY['manager'::text, 'admin'::text]))`,
    }),
    check(
      "order_shipping_events_event_type_check",
      sql`event_type = ANY (ARRAY['INFO'::text, 'STATUS_UPDATE'::text, 'TRACKING_UPDATE'::text])`
    ),
  ]
);

export const orderShippingStatus = pgTable(
  "order_shipping_status",
  {
    departure: country().notNull(),
    arrival: country().notNull(),
    marketAddress: jsonb("market_address"),
    customerAddress: jsonb("customer_address").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    departureShippingCompany: bigint("departure_shipping_company", {
      mode: "number",
    }),
    arrivalShippingCompany: bigint("arrival_shipping_company", {
      mode: "number",
    }),
    weight: bigint({ mode: "number" }),
    departureTrackingCode: text("departure_tracking_code"),
    arrivalTrackingCode: text("arrival_tracking_code"),
    departureCheckedAt: timestamp("departure_checked_at", {
      withTimezone: true,
      mode: "string",
    }),
    arrivalCheckedAt: timestamp("arrival_checked_at", {
      withTimezone: true,
      mode: "string",
    }),
    arrivalProcessedBy: uuid("arrival_processed_by"),
    departureProcessedBy: uuid("departure_processed_by"),
    status: shippingStatus().default("pending").notNull(),
    isCrossBorder: boolean("is_cross_border").generatedAlwaysAs(sql`(departure <> arrival)`),
    orderItemId: snowflake("order_item_id"),
    id: snowflake().primaryKey().notNull(),
    orderId: snowflake("order_id").notNull(),
  },
  (table) => [
    index("order_shipping_status_arrival_processed_by_idx").using(
      "btree",
      table.arrivalProcessedBy.asc().nullsLast().op("uuid_ops")
    ),
    index("order_shipping_status_arrival_shipping_company_idx").using(
      "btree",
      table.arrivalShippingCompany.asc().nullsLast().op("int8_ops")
    ),
    index("order_shipping_status_departure_processed_by_idx").using(
      "btree",
      table.departureProcessedBy.asc().nullsLast().op("uuid_ops")
    ),
    index("order_shipping_status_departure_shipping_company_idx").using(
      "btree",
      table.departureShippingCompany.asc().nullsLast().op("int8_ops")
    ),
    foreignKey({
      columns: [table.arrivalProcessedBy],
      foreignColumns: [profiles.id],
      name: "order_shipping_status_arrival_processed_by_fkey",
    })
      .onUpdate("cascade")
      .onDelete("set null"),
    foreignKey({
      columns: [table.arrivalShippingCompany],
      foreignColumns: [shippingCompanies.id],
      name: "order_shipping_status_arrival_shipping_company_fkey",
    }).onUpdate("cascade"),
    foreignKey({
      columns: [table.departureProcessedBy],
      foreignColumns: [profiles.id],
      name: "order_shipping_status_departure_processed_by_fkey",
    })
      .onUpdate("cascade")
      .onDelete("set null"),
    foreignKey({
      columns: [table.departureShippingCompany],
      foreignColumns: [shippingCompanies.id],
      name: "order_shipping_status_departure_shipping_company_fkey",
    }).onUpdate("cascade"),
    foreignKey({
      columns: [table.orderItemId],
      foreignColumns: [orderProducts.id],
      name: "order_shipping_status_order_item_id_fkey",
    }),
    foreignKey({
      columns: [table.orderId],
      foreignColumns: [orders.id],
      name: "order_shipping_status_order_id_fkey",
    }),
    pgPolicy("Admin, Manager: bypass", {
      as: "permissive",
      for: "all",
      to: ["public"],
      using: sql`(( SELECT role() AS role) = ANY (ARRAY['manager'::text, 'admin'::text]))`,
    }),
  ]
);

export const orders = pgTable(
  "orders",
  {
    userId: uuid("user_id").notNull(),
    status: orderStatus("status").default("pending"),
    shippingInfo: jsonb("shipping_info").default({}),
    totalAmount: numeric("total_amount", { mode: "number" }).notNull(),
    refundedAmount: numeric("refunded_amount", { mode: "number" }).default(0).notNull(),
    currency: currency().default(Currency.VND).notNull(),
    orderNumber: text("order_number"),
    notes: text(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    addressSnapshot: jsonb("address_snapshot"),
    marketId: snowflake("market_id").notNull(),
    id: snowflake().primaryKey().notNull(),
    paymentId: snowflake("payment_id"),
  },
  (table) => [
    index("idx_orders_status").using("btree", table.status.asc().nullsLast()),
    index("idx_orders_created_at").using(
      "btree",
      table.createdAt.desc().nullsFirst().op("timestamptz_ops")
    ),
    index("idx_orders_user_id").using("btree", table.userId.asc().nullsLast().op("uuid_ops")),
    index("idx_orders_user_id_created_at").using(
      "btree",
      table.userId.asc().nullsLast().op("timestamptz_ops"),
      table.createdAt.desc().nullsFirst().op("uuid_ops")
    ),
    foreignKey({
      columns: [table.userId],
      foreignColumns: [users.id],
      name: "orders_user_id_fkey",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.marketId],
      foreignColumns: [markets.id],
      name: "orders_market_id_fkey",
    }),
    foreignKey({
      columns: [table.paymentId],
      foreignColumns: [payments.id],
      name: "orders_payment_id_fkey",
    }),
    unique("unique_order_number").on(table.orderNumber),
    pgPolicy("Admin, Manager: bypass", {
      as: "permissive",
      for: "select",
      to: ["authenticated"],
      using: sql`(( SELECT role() AS role) = ANY (ARRAY['manager'::text, 'admin'::text]))`,
    }),
    check("check_order_total_positive", sql`total_amount > (0)::numeric`),
    check("orders_total_amount_check", sql`total_amount > (0)::numeric`),
    check("orders_refunded_amount_check_gte", sql`refunded_amount >= 0`),
    check("orders_refunded_amount_check_lte", sql`refunded_amount <= total_amount`),
  ]
);

export const paymentDrafts = pgTable(
  "payment_drafts",
  {
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    bulkSnapshot: jsonb("bulk_snapshot").default([]).notNull(),
    currency: currency().notNull(),
    country: country().notNull(),
    customerId: uuid("customer_id").notNull(),
    productVariants: jsonb("product_variants").notNull(),
    couponBulkSnapshot: jsonb("coupon_bulk_snapshot"),
    pointsToUse: integer("points_to_use").default(0),
    addressId: snowflake("address_id"),
    id: snowflake().primaryKey().notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.customerId],
      foreignColumns: [customers.id],
      name: "payment_drafts_customer_id_fkey",
    })
      .onUpdate("cascade")
      .onDelete("cascade"),
    foreignKey({
      columns: [table.addressId],
      foreignColumns: [customerAddress.id],
      name: "payment_drafts_address_id_fkey",
    }),
    pgPolicy("Service role full access on customer_service_codes", {
      as: "permissive",
      for: "all",
      to: ["service_role"],
      using: sql`true`,
    }),
    pgPolicy("Service role full access on payment_drafts", {
      as: "permissive",
      for: "all",
      to: ["service_role"],
    }),
    pgPolicy("Users can delete own payment drafts", {
      as: "permissive",
      for: "delete",
      to: ["authenticated"],
    }),
    pgPolicy("Users can insert own payment drafts", {
      as: "permissive",
      for: "insert",
      to: ["authenticated"],
    }),
    pgPolicy("Users can read own payment drafts", {
      as: "permissive",
      for: "select",
      to: ["authenticated"],
    }),
    pgPolicy("Users can update own payment drafts", {
      as: "permissive",
      for: "update",
      to: ["authenticated"],
    }),
    check(
      "payment_drafts_coupon_bulk_snapshot_check",
      sql`CHECK (jsonb_matches_schema('{
          "type": "object",
          "properties": {
            "cart": {},
            "products": {
              "additionalProperties": {
                "type": [
                  "object",
                  "string"
                ]
              }
            }
          },
          "additionalProperties": false
        }'::json, coupon_bulk_snapshot`
    ),
  ]
);

export const paymentEvents = pgTable(
  "payment_events",
  {
    id: bigint({ mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    source: text().notNull(),
    eventType: text("event_type").notNull(),
    payload: jsonb(),
    status: paymentStatus(),
    occurredAt: timestamp("occurred_at", {
      withTimezone: true,
      mode: "string",
    }).defaultNow(),
    paymentId: snowflake("payment_id").notNull(),
  },
  (table) => [
    index("idx_payment_events_occurred_at").using(
      "btree",
      table.occurredAt.desc().nullsFirst().op("timestamptz_ops")
    ),
    foreignKey({
      columns: [table.paymentId],
      foreignColumns: [payments.id],
      name: "payment_events_payment_id_fkey",
    }),
  ]
);

export const payments = pgTable(
  "payments",
  {
    userId: uuid("user_id").notNull(),
    gateway: paymentGateway().notNull(),
    method: text("method"),
    methodDescription: text("method_description"),
    amount: numeric({ mode: "number", precision: 15, scale: 2 }).notNull(),
    discountAmount: numeric("discount_amount", {
      mode: "number",
      precision: 15,
      scale: 2,
    }).default(0),
    status: paymentStatus().default("pending"),
    transactionId: text("transaction_id"),
    merchantTransactionId: text("merchant_transaction_id"),
    paymentToken: text("payment_token"),
    rawResponse: jsonb("raw_response"),
    isTest: boolean("is_test").default(false),
    countryCode: text("country_code"),
    deviceType: text("device_type"),
    utmSource: text("utm_source"),
    utmMedium: text("utm_medium"),
    utmCampaign: text("utm_campaign"),
    paidAt: timestamp("paid_at", { withTimezone: true, mode: "string" }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    currency: currency().notNull(),
    exchangeRateAtPayment: numeric("exchange_rate_at_payment", {
      mode: "number",
      precision: 15,
      scale: 6,
    }),
    localCurrencyAmount: numeric("local_currency_amount", {
      mode: "number",
      precision: 15,
      scale: 2,
    }),
    platformFee: numeric("platform_fee", {
      mode: "number",
      precision: 15,
      scale: 2,
    }),
    pgFee: numeric("pg_fee", { mode: "number", precision: 15, scale: 2 }),
    platformFeeRate: numeric("platform_fee_rate", {
      mode: "number",
      precision: 5,
      scale: 2,
    }),
    pgFeeRate: numeric("pg_fee_rate", {
      mode: "number",
      precision: 5,
      scale: 2,
    }),
    exchangeRateSource: text("exchange_rate_source"),
    baseCurrency: currency("base_currency").default(Currency.VND),
    couponDiscountAmount: numeric("coupon_discount_amount", {
      mode: "number",
    }).default(0),
    customerAddressSnapshot: jsonb("customer_address_snapshot"),
    refundedAmount: numeric("refunded_amount", {
      mode: "number",
      precision: 15,
      scale: 2,
    })
      .default(0)
      .notNull(),

    // not null if using virtual accounts
    virtualAccountRefundBankCode: text("virtual_account_refund_bank_code"),
    virtualAccountRefundAccountNumber: text("virtual_account_refund_account_number"),
    virtualAccountRefundAccountHolder: text("virtual_account_refund_account_holder"),

    paymentDraftId: snowflake("payment_draft_id"),
    pointsLedgerId: snowflake("points_ledger_id"),
    id: snowflake().primaryKey().notNull(),
  },
  (table) => [
    index("idx_payments_created_at").using(
      "btree",
      table.createdAt.desc().nullsFirst().op("timestamptz_ops")
    ),
    index("idx_payments_currency").using("btree", table.currency.asc().nullsLast().op("enum_ops")),
    index("idx_payments_currency_created_at").using(
      "btree",
      table.currency.asc().nullsLast().op("timestamptz_ops"),
      table.createdAt.desc().nullsFirst().op("enum_ops")
    ),
    index("idx_payments_currency_status").using(
      "btree",
      table.currency.asc().nullsLast().op("enum_ops"),
      table.status.asc().nullsLast().op("enum_ops")
    ),
    index("idx_payments_exchange_rate")
      .using("btree", table.exchangeRateAtPayment.asc().nullsLast().op("numeric_ops"))
      .where(sql`(exchange_rate_at_payment IS NOT NULL)`),
    index("idx_payments_gateway").using("btree", table.gateway.asc().nullsLast().op("enum_ops")),
    index("idx_payments_local_amount")
      .using("btree", table.localCurrencyAmount.asc().nullsLast().op("numeric_ops"))
      .where(sql`(local_currency_amount IS NOT NULL)`),
    index("idx_payments_merchant_transaction_id")
      .using("btree", table.merchantTransactionId.asc().nullsLast().op("text_ops"))
      .where(sql`(merchant_transaction_id IS NOT NULL)`),
    index("idx_payments_pg_fee")
      .using("btree", table.pgFee.asc().nullsLast().op("numeric_ops"))
      .where(sql`(pg_fee > (0)::numeric)`),
    index("idx_payments_platform_fee")
      .using("btree", table.platformFee.asc().nullsLast().op("numeric_ops"))
      .where(sql`(platform_fee > (0)::numeric)`),
    index("idx_payments_status").using("btree", table.status.asc().nullsLast().op("enum_ops")),
    index("idx_payments_status_created_at").using(
      "btree",
      table.status.asc().nullsLast().op("timestamptz_ops"),
      table.createdAt.desc().nullsFirst().op("timestamptz_ops")
    ),
    index("idx_payments_transaction_id")
      .using("btree", table.transactionId.asc().nullsLast().op("text_ops"))
      .where(sql`(transaction_id IS NOT NULL)`),
    index("idx_payments_user_id").using("btree", table.userId.asc().nullsLast().op("uuid_ops")),
    foreignKey({
      columns: [table.userId],
      foreignColumns: [users.id],
      name: "payments_user_id_fkey",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.paymentDraftId],
      foreignColumns: [paymentDrafts.id],
      name: "payments_payment_draft_id_fkey",
    }),
    foreignKey({
      columns: [table.pointsLedgerId],
      foreignColumns: [userPointsLedger.id],
      name: "payments_points_ledger_id_fkey",
    }),
    unique("unique_merchant_transaction_id").on(table.merchantTransactionId),
    check("check_amount_positive", sql`(amount > (0)::numeric) AND (amount >= discount_amount)`),
    check(
      "check_exchange_rate_positive",
      sql`(exchange_rate_at_payment IS NULL) OR (exchange_rate_at_payment > (0)::numeric)`
    ),
    check(
      "check_local_currency_logic",
      sql`((exchange_rate_at_payment IS NULL) AND (local_currency_amount IS NULL)) OR ((exchange_rate_at_payment IS NOT NULL) AND (local_currency_amount IS NOT NULL))`
    ),
    check("check_pg_fee_non_negative", sql`pg_fee >= (0)::numeric`),
    check(
      "check_pg_fee_rate_valid",
      sql`(pg_fee_rate >= (0)::numeric) AND (pg_fee_rate <= (100)::numeric)`
    ),
    check("check_platform_fee_non_negative", sql`platform_fee >= (0)::numeric`),
    check(
      "check_platform_fee_rate_valid",
      sql`(platform_fee_rate >= (0)::numeric) AND (platform_fee_rate <= (100)::numeric)`
    ),
    check("payments_amount_check", sql`amount > (0)::numeric`),
    check("payments_discount_amount_check", sql`discount_amount >= (0)::numeric`),
    check(
      "check_refunded_amount_logic",
      sql`(refunded_amount >= (0)::numeric) AND (refunded_amount <= amount)`
    ),
  ]
);

export const payoutItems = pgTable(
  "payout_items",
  {
    itemGrossAmount: numeric("item_gross_amount", {
      mode: "number",
      precision: 15,
      scale: 2,
    }).notNull(),
    itemPlatformFee: numeric("item_platform_fee", {
      mode: "number",
      precision: 15,
      scale: 2,
    })
      .default(0)
      .notNull(),
    itemPgFee: numeric("item_pg_fee", {
      mode: "number",
      precision: 15,
      scale: 2,
    })
      .default(0)
      .notNull(),
    itemNetAmount: numeric("item_net_amount", {
      mode: "number",
      precision: 15,
      scale: 2,
    }).notNull(),
    originalCurrency: currency("original_currency").notNull(),
    settlementCurrency: currency("settlement_currency").notNull(),
    exchangeRate: numeric("exchange_rate", { precision: 15, scale: 6 }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    orderProductId: snowflake("order_product_id").notNull(),
    id: snowflake().primaryKey().notNull(),
    payoutId: snowflake("payout_id").notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.orderProductId],
      foreignColumns: [orderProducts.id],
      name: "payout_items_order_product_id_fkey",
    }),
    foreignKey({
      columns: [table.payoutId],
      foreignColumns: [payouts.id],
      name: "payout_items_payout_id_fkey",
    }),
  ]
);

export const payouts = pgTable(
  "payouts",
  {
    periodStart: date("period_start").notNull(),
    periodEnd: date("period_end").notNull(),
    periodLabel: text("period_label").notNull(),
    grossAmount: numeric("gross_amount", {
      mode: "number",
      precision: 15,
      scale: 2,
    })
      .default(0)
      .notNull(),
    platformFee: numeric("platform_fee", {
      mode: "number",
      precision: 15,
      scale: 2,
    })
      .default(0)
      .notNull(),
    pgFee: numeric("pg_fee", { mode: "number", precision: 15, scale: 2 }).default(0).notNull(),
    exchangeFee: numeric("exchange_fee", {
      mode: "number",
      precision: 15,
      scale: 2,
    })
      .default(0)
      .notNull(),
    netAmount: numeric("net_amount", {
      mode: "number",
      precision: 15,
      scale: 2,
    })
      .default(0)
      .notNull(),
    settlementCurrency: currency("settlement_currency").notNull(),
    exchangeRate: numeric("exchange_rate", { precision: 15, scale: 6 }),
    remittanceFx: numeric("remittance_fx", { precision: 15, scale: 6 }),
    settlementRoute: text("settlement_route").notNull(),
    pgGateway: paymentGateway("pg_gateway"),
    isCrossBorder: boolean("is_cross_border").default(false).notNull(),
    status: text().default("draft"),
    payoutMethod: text("payout_method").default("bank_transfer"),
    transactionReference: text("transaction_reference"),
    notes: text(),
    approvedBy: uuid("approved_by"),
    approvedAt: timestamp("approved_at", {
      withTimezone: true,
      mode: "string",
    }),
    processedAt: timestamp("processed_at", {
      withTimezone: true,
      mode: "string",
    }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    bankNameSnapshot: text("bank_name_snapshot"),
    bankCodeSnapshot: text("bank_code_snapshot"),
    accountNumberSnapshot: text("account_number_snapshot"),
    accountHolderSnapshot: text("account_holder_snapshot"),
    destinationBankAccountId: bigint("destination_bank_account_id", {
      mode: "number",
    }),
    originBankAccountId: bigint("origin_bank_account_id", {
      mode: "number",
    }),
    marketId: snowflake("market_id"),
    id: snowflake().primaryKey().notNull(),
  },
  (table) => [
    index("idx_payouts_cross_border").using(
      "btree",
      table.isCrossBorder.asc().nullsLast().op("bool_ops")
    ),
    index("idx_payouts_gateway").using("btree", table.pgGateway.asc().nullsLast().op("enum_ops")),
    index("idx_payouts_period").using(
      "btree",
      table.periodStart.asc().nullsLast().op("date_ops"),
      table.periodEnd.asc().nullsLast().op("date_ops")
    ),
    index("idx_payouts_route").using(
      "btree",
      table.settlementRoute.asc().nullsLast().op("text_ops")
    ),
    index("idx_payouts_status").using("btree", table.status.asc().nullsLast().op("text_ops")),
    index("payouts_approved_by_idx").using(
      "btree",
      table.approvedBy.asc().nullsLast().op("uuid_ops")
    ),
    foreignKey({
      columns: [table.approvedBy],
      foreignColumns: [users.id],
      name: "payouts_approved_by_fkey",
    }),
    foreignKey({
      columns: [table.destinationBankAccountId],
      foreignColumns: [marketBankAccounts.id],
      name: "payouts_destination_bank_account_id_fkey",
    }),
    foreignKey({
      columns: [table.originBankAccountId],
      foreignColumns: [marketBankAccounts.id],
      name: "payouts_origin_bank_account_id_fkey",
    }),
    foreignKey({
      columns: [table.marketId],
      foreignColumns: [markets.id],
      name: "payouts_market_id_fkey",
    }),
    check(
      "check_amounts_non_negative",
      sql`(gross_amount >= (0)::numeric) AND (platform_fee >= (0)::numeric) AND (pg_fee >= (0)::numeric) AND (exchange_fee >= (0)::numeric)`
    ),
    check(
      "check_net_amount_calculation",
      sql`net_amount = (((gross_amount - platform_fee) - pg_fee) - exchange_fee)`
    ),
    check("check_period_valid", sql`period_end >= period_start`),
    check(
      "payouts_payout_method_check",
      sql`payout_method = ANY (ARRAY['bank_transfer'::text, 'wire_transfer'::text, 'digital_wallet'::text])`
    ),
    check(
      "payouts_status_check",
      sql`status = ANY (ARRAY['draft'::text, 'pending_approval'::text, 'approved'::text, 'processing'::text, 'completed'::text, 'failed'::text, 'cancelled'::text])`
    ),
  ]
);
export const profiles = pgTable(
  "profiles",
  {
    id: uuid().primaryKey().notNull(),
    role: appRole().default("customer").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    country: country().default(Country.VN).notNull(),
    email: text().notNull(),
    expoPushToken: text("expo_push_token"),
    language: language().default(Language.VI).notNull(),
    currency: currency().default(Currency.VND).notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.id],
      foreignColumns: [users.id],
      name: "profiles_id_fkey",
    }).onUpdate("cascade"),
    pgPolicy("User: can edit their own profiies + CLS is applied in trg", {
      as: "permissive",
      for: "update",
      to: ["authenticated"],
      using: sql`(( SELECT auth.uid() AS uid) = id)`,
    }),
    pgPolicy("User: can view their own profiles", {
      as: "permissive",
      for: "select",
      to: ["authenticated"],
    }),
  ]
);

export const productsExchangeRates = pgTable(
  "products_exchange_rates",
  {
    toCurrency: currency("to_currency").notNull(),
    rate: numeric({ mode: "number" }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    productId: snowflake("product_id").notNull(),
  },
  (table) => [
    index("idx_products_exchange_rates_currency").using(
      "btree",
      table.toCurrency.asc().nullsLast().op("enum_ops")
    ),
    foreignKey({
      columns: [table.productId],
      foreignColumns: [products.id],
      name: "products_exchange_rates_product_id_fkey",
    }),
    pgPolicy("마켓만 상품 적용 환율 수정 가능", {
      as: "permissive",
      for: "all",
      to: ["authenticated"],
      using: sql`( SELECT private.is_product_owner(products_exchange_rates.product_id) AS is_product_owner)`,
    }),
    pgPolicy("모든 사람 상품 적용 환율 조회 가능", {
      as: "permissive",
      for: "select",
      to: ["public"],
    }),
    check("products_exchange_rates_rate_check", sql`rate > (0)::numeric`),
  ]
);

export const reviewHelpfulVote = pgTable(
  "review_helpful_vote",
  {
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    votedBy: uuid("voted_by").notNull(),
    helpful: boolean().default(true).notNull(),
    id: snowflake().primaryKey().notNull(),
    reviewId: snowflake("review_id").notNull(),
  },
  (table) => [
    index("review_helpful_vote_voted_by_idx").using(
      "btree",
      table.votedBy.asc().nullsLast().op("uuid_ops")
    ),
    uniqueIndex("ux_review_helpful_vote_review_id_voted_by").using(
      "btree",
      table.reviewId,
      table.votedBy
    ),
    foreignKey({
      columns: [table.votedBy],
      foreignColumns: [customers.id],
      name: "review_helpful_vote_voted_by_fkey",
    })
      .onUpdate("cascade")
      .onDelete("cascade"),
    foreignKey({
      columns: [table.reviewId],
      foreignColumns: [reviews.id],
      name: "review_helpful_vote_review_id_fkey",
    }),
    pgPolicy("User can delete their own vote", {
      as: "permissive",
      for: "delete",
      to: ["public"],
      using: sql`(( SELECT auth.uid() AS uid) = voted_by)`,
    }),
    pgPolicy("Users can insert review_vote", {
      as: "permissive",
      for: "insert",
      to: ["public"],
    }),
  ]
);

export const reviewReports = pgTable(
  "review_reports",
  {
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    reportedBy: uuid("reported_by").notNull(),
    reason: reviewReportReason().notNull(),
    description: text(),
    status: text().default("pending").notNull(),
    handledBy: uuid("handled_by"),
    handledAt: timestamp("handled_at", { withTimezone: true, mode: "string" }),
    id: snowflake().primaryKey().notNull(),
    reviewId: snowflake("review_id").notNull(),
  },
  (table) => [
    index("review_reports_handled_by_idx").using(
      "btree",
      table.handledBy.asc().nullsLast().op("uuid_ops")
    ),
    index("review_reports_reported_by_idx").using(
      "btree",
      table.reportedBy.asc().nullsLast().op("uuid_ops")
    ),
    uniqueIndex("ux_review_reports_review_id_reported_by").using(
      "btree",
      table.reviewId,
      table.reportedBy
    ),
    foreignKey({
      columns: [table.handledBy],
      foreignColumns: [users.id],
      name: "review_reports_handled_by_fkey",
    }),
    foreignKey({
      columns: [table.reportedBy],
      foreignColumns: [customers.id],
      name: "review_reports_reported_by_fkey",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.reviewId],
      foreignColumns: [reviews.id],
      name: "review_reports_review_id_fkey",
    }),
    pgPolicy("Admin, Manager: bypass", {
      as: "permissive",
      for: "all",
      to: ["public"],
      using: sql`(( SELECT role() AS role) = ANY (ARRAY['admin'::text, 'manager'::text]))`,
    }),
    pgPolicy("users can report reviews", {
      as: "permissive",
      for: "insert",
      to: ["authenticated"],
    }),
    pgPolicy("users can view own reports", {
      as: "permissive",
      for: "select",
      to: ["authenticated"],
    }),
  ]
);

export const reviews = pgTable(
  "reviews",
  {
    customerId: uuid("customer_id"),
    rating: numeric({ mode: "number" }).default(5).notNull(),
    content: text().notNull(),
    images: jsonb().$type<ReviewImageDto[]>().default([]).notNull(),
    sellerComment: text("seller_comment"),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    meta: jsonb().default({}).notNull(),
    orderId: uuid("order_id"),
    isHidden: boolean("is_hidden").default(false).notNull(),
    productId: snowflake("product_id"),
    id: snowflake().primaryKey().notNull(),
  },
  (table) => [
    index("reviews_customer_id_idx").using(
      "btree",
      table.customerId.asc().nullsLast().op("uuid_ops")
    ),
    index("reviews_product_id_idx").using(
      "btree",
      table.productId.asc().nullsLast().op("int8_ops")
    ),
    foreignKey({
      columns: [table.customerId],
      foreignColumns: [customers.id],
      name: "reviews_customer_id_fkey",
    })
      .onUpdate("cascade")
      .onDelete("cascade"),
    foreignKey({
      columns: [table.productId],
      foreignColumns: [products.id],
      name: "reviews_product_id_fkey",
    }),
    pgPolicy("Allow all to read reviews", {
      as: "permissive",
      for: "select",
      to: ["public"],
      using: sql`(NOT is_hidden)`,
    }),
    pgPolicy("Customer can delete their own reviews", {
      as: "permissive",
      for: "delete",
      to: ["public"],
    }),
    pgPolicy("Customer can insert reviews", {
      as: "permissive",
      for: "insert",
      to: ["public"],
    }),
  ]
);

export const sellers = pgTable(
  "sellers",
  {
    id: uuid().primaryKey().notNull(),
    country: country().default(Country.VN).notNull(),
    realName: text("real_name").notNull(),
    phoneNumber: text("phone_number"),
    status: text().default("active"),
    verificationStatus: text("verification_status").default("pending"),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    email: text().notNull(),
  },
  (table) => [
    index("idx_sellers_country").using("btree", table.country.asc().nullsLast().op("enum_ops")),
    index("idx_sellers_status").using("btree", table.status.asc().nullsLast().op("text_ops")),
    foreignKey({
      columns: [table.id],
      foreignColumns: [profiles.id],
      name: "sellers_id_fkey",
    })
      .onUpdate("cascade")
      .onDelete("cascade"),
    pgPolicy("셀러: 자기 자신 수정 가능", {
      as: "permissive",
      for: "update",
      to: ["public"],
      using: sql`(id = ( SELECT auth.uid() AS uid))`,
    }),
    pgPolicy("셀러: 자기 자신 조회 가능", {
      as: "permissive",
      for: "select",
      to: ["public"],
    }),
    check(
      "sellers_status_check",
      sql`status = ANY (ARRAY['active'::text, 'suspended'::text, 'pending_verification'::text])`
    ),
    check(
      "sellers_verification_status_check",
      sql`verification_status = ANY (ARRAY['pending'::text, 'verified'::text, 'rejected'::text])`
    ),
  ]
);

export const settlementBanks = pgTable(
  "settlement_banks",
  {
    id: bigint({ mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    displayName: text("display_name").notNull(),
    englishName: text("english_name"),
    bankCode: text("bank_code"),
    swiftCode: text("swift_code"),
    country: country().notNull(),
    supportsDomestic: boolean("supports_domestic").default(true),
    supportsInternational: boolean("supports_international").default(false),
    minSettlementAmount: numeric("min_settlement_amount", {
      mode: "number",
      precision: 15,
      scale: 2,
    }).default(0),
    maxSettlementAmount: numeric("max_settlement_amount", {
      mode: "number",
      precision: 15,
      scale: 2,
    }),
    domesticFee: numeric("domestic_fee", {
      mode: "number",
      precision: 15,
      scale: 2,
    }).default(0),
    internationalFee: numeric("international_fee", {
      mode: "number",
      precision: 15,
      scale: 2,
    }).default(0),
    isActive: boolean("is_active").default(true).notNull(),
    description: text(),
    notes: text(),
  },
  (table) => [
    index("idx_settlement_banks_active").using(
      "btree",
      table.isActive.asc().nullsLast().op("bool_ops")
    ),
    index("idx_settlement_banks_country").using(
      "btree",
      table.country.asc().nullsLast().op("enum_ops")
    ),
    index("idx_settlement_banks_support").using(
      "btree",
      table.supportsDomestic.asc().nullsLast().op("bool_ops"),
      table.supportsInternational.asc().nullsLast().op("bool_ops")
    ),
    pgPolicy("셀러: 정산 은행 종류 확인 가능", {
      as: "permissive",
      for: "select",
      to: ["public"],
      using: sql`(( SELECT role() AS role) = 'seller'::text)`,
    }),
    check(
      "check_settlement_banks_amounts",
      sql`(min_settlement_amount >= (0)::numeric) AND ((max_settlement_amount IS NULL) OR (max_settlement_amount >= min_settlement_amount))`
    ),
  ]
);

export const shippingCompanies = pgTable(
  "shipping_companies",
  {
    id: bigint({ mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    enName: text("en_name").notNull(),
    name: text().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    country: country().default(Country.VN).notNull(),
  },
  (table) => [
    pgPolicy("Allow all to read shipping companies", {
      as: "permissive",
      for: "select",
      to: ["public"],
      using: sql`true`,
    }),
  ]
);

export const vnAddressMapping = pgTable(
  "vn_address_mapping",
  {
    id: bigserial({ mode: "bigint" }).primaryKey().notNull(),
    provinceName: text("province_name"),
    districtName: text("district_name"),
    wardName: text("ward_name"),
    ghnProvinceId: integer("ghn_province_id"),
    ghnDistrictId: integer("ghn_district_id"),
    ghnWardCode: text("ghn_ward_code"),
    openapiProvinceCode: text("openapi_province_code"),
    openapiDistrictCode: text("openapi_district_code"),
    openapiWardCode: text("openapi_ward_code"),
    vtpProvinceId: text("vtp_province_id"),
    vtpDistrictId: text("vtp_district_id"),
    vtpWardId: text("vtp_ward_id"),
    matchType: text("match_type"),
    searchText: text("search_text"),
  },
  (table) => [
    index("idx_ghn_district_id").using(
      "btree",
      table.ghnDistrictId.asc().nullsLast().op("int4_ops")
    ),
    index("idx_ghn_province_id").using(
      "btree",
      table.ghnProvinceId.asc().nullsLast().op("int4_ops")
    ),
    index("idx_ghn_ward_code").using("btree", table.ghnWardCode.asc().nullsLast().op("text_ops")),
    index("idx_openapi_district_code").using(
      "btree",
      table.openapiDistrictCode.asc().nullsLast().op("text_ops")
    ),
    index("idx_openapi_province_code").using(
      "btree",
      table.openapiProvinceCode.asc().nullsLast().op("text_ops")
    ),
    index("idx_openapi_ward_code").using(
      "btree",
      table.openapiWardCode.asc().nullsLast().op("text_ops")
    ),
    index("idx_vn_address_mapping_search_text").using(
      "gin",
      table.searchText.asc().nullsLast().op("gin_trgm_ops")
    ),
    index("idx_vtp_district_id").using(
      "btree",
      table.vtpDistrictId.asc().nullsLast().op("text_ops")
    ),
    index("idx_vtp_province_id").using(
      "btree",
      table.vtpProvinceId.asc().nullsLast().op("text_ops")
    ),
    index("idx_vtp_ward_id").using("btree", table.vtpWardId.asc().nullsLast().op("text_ops")),
    pgPolicy("Admin, Manager: bypass", {
      as: "permissive",
      for: "all",
      to: ["authenticated"],
      using: sql`(( SELECT role() AS role) = ANY (ARRAY['admin'::text, 'manager'::text]))`,
    }),
  ]
);

export const wishlist = pgTable(
  "wishlist",
  {
    customerId: uuid("customer_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    productId: snowflake("product_id").notNull(),
    id: snowflake().primaryKey().notNull(),
  },
  (table) => [
    index("idx_wishlist_customer_id").using(
      "btree",
      table.customerId.asc().nullsLast().op("uuid_ops")
    ),
    index("wishlist_updated_at_idx").using(
      "btree",
      table.updatedAt.asc().nullsLast().op("timestamptz_ops")
    ),
    foreignKey({
      columns: [table.customerId],
      foreignColumns: [customers.id],
      name: "wishlist_customer_id_fkey",
    })
      .onUpdate("cascade")
      .onDelete("cascade"),
    foreignKey({
      columns: [table.productId],
      foreignColumns: [products.id],
      name: "wishlist_product_id_fkey",
    }),
    pgPolicy("Enable delete for users based on user_id", {
      as: "permissive",
      for: "delete",
      to: ["authenticated"],
      using: sql`((( SELECT auth.uid() AS uid) = customer_id) AND (( SELECT role() AS role) = 'customer'::text))`,
    }),
    pgPolicy("wishlist_insert_policy", {
      as: "permissive",
      for: "insert",
      to: ["authenticated"],
    }),
    pgPolicy("wishlist_select_policy", {
      as: "permissive",
      for: "select",
      to: ["authenticated"],
    }),
  ]
);

export const coupons = pgTable(
  "coupons",
  {
    id: snowflake().primaryKey().notNull(),
    code: text().notNull(),
    discountValue: numeric("discount_value", { mode: "number" }).notNull(),
    currency: currency().default(Currency.VND).notNull(),
    issuedBy: text("issued_by").notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    description: text(),
    discountType: text("discount_type").notNull(),
    endDate: timestamp("end_date", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    issueType: text("issue_type"),
    maxDiscountAmount: numeric("max_discount_amount", { mode: "number" }),
    minPurchaseAmount: numeric("min_purchase_amount", {
      mode: "number",
    }).default(0),
    name: text().notNull(),
    startDate: timestamp("start_date", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    totalQuantity: integer("total_quantity"),
    unlimited: boolean().default(false).notNull(),
    downloadableOnlyWithDlCode: boolean("downloadable_only_with_dl_code").default(false).notNull(),
    usedQuantity: integer("used_quantity").default(0).notNull(),
    downloadedQuantity: integer("downloaded_quantity").default(0).notNull(),
    expireDue: integer("expire_due").default(30).notNull(),
    targetCountry: country("target_country"),
    issuedByMarketId: snowflake("issued_by_market_id"),
    targetMarketId: snowflake("target_market_id"),
    targetProductIds: snowflake("target_product_ids").array(),
    targetCategoryIds: snowflake("target_category_ids").array(),
  },
  (table) => [
    index("idx_coupons_active_dates")
      .using(
        "btree",
        table.isActive.asc().nullsLast().op("timestamptz_ops"),
        table.startDate.asc().nullsLast().op("timestamptz_ops"),
        table.endDate.asc().nullsLast().op("timestamptz_ops")
      )
      .where(sql`(is_active = true)`),
    index("idx_coupons_code").using("btree", table.code.asc().nullsLast().op("text_ops")),
    foreignKey({
      columns: [table.issuedByMarketId],
      foreignColumns: [markets.id],
      name: "coupons_issued_by_market_id_fkey",
    }),
    foreignKey({
      columns: [table.targetMarketId],
      foreignColumns: [markets.id],
      name: "coupons_target_market_id_fkey",
    }),
    unique("coupons_code_key").on(table.code),
    pgPolicy("Admin, Manager: bypass", {
      as: "permissive",
      for: "all",
      to: ["authenticated"],
      using: sql`(( SELECT role() AS role) = ANY (ARRAY['admin'::text, 'manager'::text]))`,
    }),
    pgPolicy("Coupons are viewable by everyone when active", {
      as: "permissive",
      for: "select",
      to: ["public"],
    }),
    check(
      "coupons_issued_by_check",
      sql`issued_by = ANY (ARRAY['platform'::text, 'market'::text])`
    ),
    check("coupons_min_order_amount_check", sql`min_purchase_amount >= (0)::numeric`),
    check("valid_date_range", sql`end_date > start_date`),
    check(
      "coupons_dl_code_check",
      sql`NOT ((issued_by = 'market'::text) AND (downloadable_only_with_dl_code = true))`
    ),
    check("coupons_code_upper_case_check", sql`code = upper(code)`),
    check(
      "coupons_discount_type_check",
      sql`discount_type = ANY (ARRAY['percentage'::text, 'exact'::text])`
    ),
    check(
      "coupons_discount_value_check",
      sql`((discount_type = 'percentage'::text) AND (discount_value > (0)::numeric) AND (discount_value <= (100)::numeric)) OR ((discount_type = 'exact'::text) AND (discount_value > (0)::numeric))`
    ),
    check(
      "coupons_max_discount_amount_check",
      sql`(max_discount_amount IS NULL) OR (max_discount_amount > (0)::numeric)`
    ),
    check(
      "coupons_quantity_check",
      sql`((unlimited = true) AND (total_quantity IS NULL)) OR ((unlimited = false) AND (total_quantity > 0))`
    ),
    check("coupons_used_quantity_check", sql`used_quantity >= 0`),
  ]
);

export const customerServiceCodes = pgTable(
  "customer_service_codes",
  {
    id: serial().primaryKey().notNull(),
    customerId: uuid("customer_id").notNull(),
    serviceCode: text("service_code").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true, mode: "string" })
      .default(sql`(now() + make_interval(days => 7))`)
      .notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.customerId],
      foreignColumns: [customers.id],
      name: "customer_service_codes_customer_id_fkey",
    })
      .onUpdate("cascade")
      .onDelete("cascade"),
    pgPolicy("Customer: can view their own code", {
      as: "permissive",
      for: "select",
      to: ["authenticated"],
      using: sql`(( SELECT auth.uid() AS uid) = customer_id)`,
    }),
  ]
);

export const couponDownloadCodes = pgTable(
  "coupon_download_codes",
  {
    id: snowflake().primaryKey().notNull(),
    code: text().notNull(),
    usedBy: uuid("used_by"),
    isUsed: boolean("is_used")
      .notNull()
      .generatedAlwaysAs(sql`(used_by IS NOT NULL)`),
    isActive: boolean("is_active").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    name: text(),
    description: text(),
    startDate: timestamp("start_date", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    endDate: timestamp("end_date", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    couponId: snowflake("coupon_id").notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.usedBy],
      foreignColumns: [customers.id],
      name: "coupon_download_codes_used_by_fkey",
    })
      .onUpdate("cascade")
      .onDelete("set null"),
    foreignKey({
      columns: [table.couponId],
      foreignColumns: [coupons.id],
      name: "coupon_download_codes_coupon_id_fkey",
    }),
    unique("coupon_download_codes_code_key").on(table.code),
    check("coupon_download_codes_valid_date_range_check", sql`end_date > start_date`),
    check("coupon_dl_code_upper_case_check", sql`code = upper(code)`),
  ]
);

export const paymentTokens = pgTable(
  "payment_tokens",
  {
    customerId: uuid("customer_id"),
    maskedCardInfo: text("masked_card_info").notNull(),
    token: text().notNull(),
    id: snowflake().primaryKey().notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.customerId],
      foreignColumns: [customers.id],
      name: "payment_tokens_customer_id_fkey",
    })
      .onUpdate("cascade")
      .onDelete("set null"),
  ]
);

export const refundRequests = pgTable(
  "refund_requests",
  {
    orderId: snowflake("order_id").notNull(),
    paymentId: snowflake("payment_id").notNull(),
    userId: uuid("user_id").notNull(),
    type: refundRequestType().notNull(),
    status: refundRequestStatus().default("requested").notNull(),
    requestedAmount: numeric("requested_amount", {
      mode: "number",
      precision: 15,
      scale: 2,
    }),
    reasonCode: text("reason_code"),
    reasonDetail: text("reason_detail"),
    reasonImage: jsonb("reason_image").$type<ImageDto[]>().notNull(),
    approvedBy: uuid("approved_by"),
    approvedAt: timestamp("approved_at", {
      withTimezone: true,
      mode: "string",
    }),
    rejectedBy: uuid("rejected_by"),
    rejectedAt: timestamp("rejected_at", {
      withTimezone: true,
      mode: "string",
    }),
    rejectionReason: text("rejection_reason"),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    id: snowflake().primaryKey().notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.orderId],
      foreignColumns: [orders.id],
      name: "refund_requests_order_id_fkey",
    }),
    foreignKey({
      columns: [table.paymentId],
      foreignColumns: [payments.id],
      name: "refund_requests_payment_id_fkey",
    }),
    foreignKey({
      columns: [table.userId],
      foreignColumns: [users.id],
      name: "refund_requests_user_id_fkey",
    }),
    foreignKey({
      columns: [table.approvedBy],
      foreignColumns: [users.id],
      name: "refund_requests_approved_by_fkey",
    }),
    foreignKey({
      columns: [table.rejectedBy],
      foreignColumns: [users.id],
      name: "refund_requests_rejected_by_fkey",
    }),
    index("idx_refund_requests_order_id").using(
      "btree",
      table.orderId.asc().nullsLast().op("int8_ops")
    ),
    index("idx_refund_requests_payment_id").using(
      "btree",
      table.paymentId.asc().nullsLast().op("int8_ops")
    ),
    index("idx_refund_requests_user_id").using(
      "btree",
      table.userId.asc().nullsLast().op("uuid_ops")
    ),
    index("idx_refund_requests_status").using(
      "btree",
      table.status.asc().nullsLast().op("enum_ops")
    ),
    index("idx_refund_requests_type").using("btree", table.type.asc().nullsLast().op("enum_ops")),
  ]
);

export const refunds = pgTable(
  "refunds",
  {
    refundRequestId: snowflake("refund_request_id"),
    paymentId: snowflake("payment_id").notNull(),
    amount: numeric({ mode: "number", precision: 15, scale: 2 }).notNull(),
    currency: currency().notNull(),
    status: refundStatus().default("pending").notNull(),
    provider: text("provider").default("megapay").notNull(),
    pgRefundId: text("pg_refund_id"),
    pgResultCd: text("pg_result_cd"),
    pgResultMsg: text("pg_result_msg"),
    rawResponse: jsonb("raw_response"),
    requestedAt: timestamp("requested_at", {
      withTimezone: true,
      mode: "string",
    })
      .defaultNow()
      .notNull(),
    processedAt: timestamp("processed_at", {
      withTimezone: true,
      mode: "string",
    }),
    failedAt: timestamp("failed_at", {
      withTimezone: true,
      mode: "string",
    }),
    failureReason: text("failure_reason"),
    merchantFee: numeric("merchant_fee", {
      mode: "number",
      precision: 15,
      scale: 2,
    }),
    remainAmount: numeric("remain_amount", {
      mode: "number",
      precision: 15,
      scale: 2,
    }),
    inquiryRawResponse: jsonb("inquiry_raw_response"),
    id: snowflake().primaryKey().notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.paymentId],
      foreignColumns: [payments.id],
      name: "refunds_payment_id_fkey",
    }),
    foreignKey({
      columns: [table.refundRequestId],
      foreignColumns: [refundRequests.id],
      name: "refunds_refund_request_id_fkey",
    }),
    check("refunds_amount_check", sql`amount > (0)::numeric`),
    index("idx_refunds_payment_id").using(
      "btree",
      table.paymentId.asc().nullsLast().op("int8_ops")
    ),
    index("idx_refunds_refund_request_id").using(
      "btree",
      table.refundRequestId.asc().nullsLast().op("int8_ops")
    ),
    index("idx_refunds_status").using("btree", table.status.asc().nullsLast().op("enum_ops")),
  ]
);

export const marketShippingInfo = pgTable(
  "market_shipping_info",
  {
    companyId: bigint("company_id", { mode: "number" }).notNull(),
    cost: numeric({ mode: "number" }).default(0).notNull(),
    returnCost: numeric("return_cost", { mode: "number" }).notNull(),
    suburbExtraCost: numeric("suburb_extra_cost", { mode: "number" }).default(0),
    freeAbove: numeric("free_above", { mode: "number" }),
    currency: currency().notNull(),
    country: country().notNull(),
    isInternational: boolean("is_international").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    returnPolicy: text("return_policy").default("no_return").notNull(),
    shippingDays: text("shipping_days").notNull(),
    marketAddress: snowflake("market_address"),
    id: snowflake().primaryKey().notNull(),
    marketId: snowflake("market_id").notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.companyId],
      foreignColumns: [shippingCompanies.id],
      name: "market_shipping_info_company_id_fkey",
    }).onUpdate("cascade"),
    foreignKey({
      columns: [table.marketAddress],
      foreignColumns: [marketAddress.id],
      name: "market_shipping_info_market_address_fkey",
    }),
    foreignKey({
      columns: [table.marketId],
      foreignColumns: [markets.id],
      name: "market_shipping_info_market_id_fkey",
    }),
    pgPolicy("market_shipping_info_policy", {
      as: "permissive",
      for: "all",
      to: ["public"],
      using: sql`((( SELECT role() AS role) = 'seller'::text) AND ( SELECT private.is_market_owner(market_shipping_info.market_id) AS is_market_owner))`,
    }),
  ]
);
export const productAnalyticsScoresInPrivate = privateSchema
  .materializedView("product_analytics_scores", {
    productId: snowflake("product_id"),
    totalScore: numeric("total_score", { mode: "number" }),
    normalizedScore: doublePrecision("normalized_score"),
    rawViewCount: bigint("raw_view_count", { mode: "number" }),
    rawClickCount: bigint("raw_click_count", { mode: "number" }),
    rawWishCount: bigint("raw_wish_count", { mode: "number" }),
    rawCartCount: bigint("raw_cart_count", { mode: "number" }),
    rawPurchaseCount: bigint("raw_purchase_count", { mode: "number" }),
    lastUpdated: timestamp("last_updated", {
      withTimezone: true,
      mode: "string",
    }),
  })
  .as(
    sql`WITH event_counts_with_decay AS ( SELECT product_analytics.product_id, sum( CASE WHEN product_analytics.event = 'view'::text THEN 0::numeric * exp('-0.05'::numeric * EXTRACT(day FROM now() - product_analytics.created_at)) ELSE 0::numeric END) AS view_count, sum( CASE WHEN product_analytics.event = 'click'::text THEN 1::numeric * exp('-0.05'::numeric * EXTRACT(day FROM now() - product_analytics.created_at)) ELSE 0::numeric END) AS click_count, sum( CASE WHEN product_analytics.event = 'wish'::text THEN 2::numeric * exp('-0.05'::numeric * EXTRACT(day FROM now() - product_analytics.created_at)) ELSE 0::numeric END) AS wish_count, sum( CASE WHEN product_analytics.event = 'cart'::text THEN 2::numeric * exp('-0.05'::numeric * EXTRACT(day FROM now() - product_analytics.created_at)) ELSE 0::numeric END) AS cart_count, sum( CASE WHEN product_analytics.event = 'purchase'::text THEN 5::numeric * exp('-0.05'::numeric * EXTRACT(day FROM now() - product_analytics.created_at)) ELSE 0::numeric END) AS purchase_count, count( CASE WHEN product_analytics.event = 'view'::text THEN 1 ELSE NULL::integer END) AS raw_view_count, count( CASE WHEN product_analytics.event = 'click'::text THEN 1 ELSE NULL::integer END) AS raw_click_count, count( CASE WHEN product_analytics.event = 'wish'::text THEN 1 ELSE NULL::integer END) AS raw_wish_count, count( CASE WHEN product_analytics.event = 'cart'::text THEN 1 ELSE NULL::integer END) AS raw_cart_count, count( CASE WHEN product_analytics.event = 'purchase'::text THEN 1 ELSE NULL::integer END) AS raw_purchase_count FROM product_analytics WHERE product_analytics.product_id IS NOT NULL AND product_analytics.created_at > (CURRENT_DATE - '30 days'::interval) GROUP BY product_analytics.product_id ), total_scores AS ( SELECT event_counts_with_decay.product_id, event_counts_with_decay.view_count + event_counts_with_decay.click_count + event_counts_with_decay.wish_count + event_counts_with_decay.cart_count + event_counts_with_decay.purchase_count AS total_score, event_counts_with_decay.raw_view_count, event_counts_with_decay.raw_click_count, event_counts_with_decay.raw_wish_count, event_counts_with_decay.raw_cart_count, event_counts_with_decay.raw_purchase_count FROM event_counts_with_decay ), max_score AS ( SELECT GREATEST(1::numeric, max(total_scores_1.total_score)) AS max_score_value FROM total_scores total_scores_1 ) SELECT total_scores.product_id, total_scores.total_score, total_scores.total_score::double precision / max_score.max_score_value::double precision AS normalized_score, total_scores.raw_view_count, total_scores.raw_click_count, total_scores.raw_wish_count, total_scores.raw_cart_count, total_scores.raw_purchase_count, now() AS last_updated FROM total_scores, max_score ORDER BY (total_scores.total_score::double precision / max_score.max_score_value::double precision) DESC`
  );

export const marketFollowCountsInPrivate = privateSchema
  .materializedView("market_follow_counts", {
    marketId: snowflake("market_id").unique(),
    marketTag: text("market_tag"),
    marketName: text("market_name"),
    followCount: bigint("follow_count", { mode: "number" }),
    lastUpdated: timestamp("last_updated", {
      withTimezone: true,
      mode: "string",
    }),
  })
  .as(
    sql`SELECT m.id AS market_id, m.tag AS market_tag, m.en_name AS market_name, COALESCE(count(mf.id), 0::bigint) AS follow_count, now() AS last_updated FROM markets m LEFT JOIN market_followers mf ON m.id = mf.market_id GROUP BY m.id, m.tag, m.en_name`
  );

export const productRatingsInPrivate = privateSchema
  .materializedView("product_ratings", {
    productId: snowflake("product_id"),
    reviewCount: bigint("review_count", { mode: "number" }),
    avgRating: numeric("avg_rating", { mode: "number" }),
    minRating: numeric("min_rating", { mode: "number" }),
    maxRating: numeric("max_rating", { mode: "number" }),
    lastUpdated: timestamp("last_updated", {
      withTimezone: true,
      mode: "string",
    }),
  })
  .as(
    sql`SELECT reviews.product_id, count(*) AS review_count, round(avg(reviews.rating), 2) AS avg_rating, min(reviews.rating) AS min_rating, max(reviews.rating) AS max_rating, now() AS last_updated FROM reviews WHERE reviews.is_hidden = false GROUP BY reviews.product_id`
  );

export const mvSettlementPeriodStatsInPrivate = privateSchema
  .materializedView("mv_settlement_period_stats", {
    periodMonth: timestamp("period_month", {
      withTimezone: true,
      mode: "string",
    }),
    periodLabel: text("period_label"),
    periodStart: date("period_start"),
    periodEnd: date("period_end"),
    pgGateway: paymentGateway("pg_gateway"),
    settlementCurrency: currency("settlement_currency"),
    totalPayouts: bigint("total_payouts", { mode: "number" }),
    uniqueMarkets: bigint("unique_markets", { mode: "number" }),
    totalGrossAmount: numeric("total_gross_amount", { mode: "number" }),
    totalPlatformFee: numeric("total_platform_fee", { mode: "number" }),
    totalPgFee: numeric("total_pg_fee", { mode: "number" }),
    totalExchangeFee: numeric("total_exchange_fee", { mode: "number" }),
    totalNetAmount: numeric("total_net_amount", { mode: "number" }),
    avgGrossAmount: numeric("avg_gross_amount", { mode: "number" }),
    avgNetAmount: numeric("avg_net_amount", { mode: "number" }),
    draftCount: bigint("draft_count", { mode: "number" }),
    pendingApprovalCount: bigint("pending_approval_count", { mode: "number" }),
    approvedCount: bigint("approved_count", { mode: "number" }),
    processingCount: bigint("processing_count", { mode: "number" }),
    completedCount: bigint("completed_count", { mode: "number" }),
    failedCount: bigint("failed_count", { mode: "number" }),
    crossBorderCount: bigint("cross_border_count", { mode: "number" }),
    domesticCount: bigint("domestic_count", { mode: "number" }),
    crossBorderGrossAmount: numeric("cross_border_gross_amount", {
      mode: "number",
    }),
    domesticGrossAmount: numeric("domestic_gross_amount", { mode: "number" }),
    crossBorderRatioPercent: numeric("cross_border_ratio_percent", {
      mode: "number",
    }),
    totalFeeRatePercent: numeric("total_fee_rate_percent", { mode: "number" }),
    firstPayoutCreated: timestamp("first_payout_created", {
      withTimezone: true,
      mode: "string",
    }),
    lastPayoutCreated: timestamp("last_payout_created", {
      withTimezone: true,
      mode: "string",
    }),
    last24HCount: bigint("last_24h_count", { mode: "number" }),
    refreshedAt: timestamp("refreshed_at", {
      withTimezone: true,
      mode: "string",
    }),
  })
  .as(
    sql`SELECT date_trunc('month'::text, p.period_start::timestamp with time zone) AS period_month, p.period_label, p.period_start, p.period_end, p.pg_gateway, p.settlement_currency, count(*) AS total_payouts, count(DISTINCT p.market_id) AS unique_markets, sum(p.gross_amount) AS total_gross_amount, sum(p.platform_fee) AS total_platform_fee, sum(p.pg_fee) AS total_pg_fee, sum(p.exchange_fee) AS total_exchange_fee, sum(p.net_amount) AS total_net_amount, avg(p.gross_amount) AS avg_gross_amount, avg(p.net_amount) AS avg_net_amount, count(*) FILTER (WHERE p.status = 'draft'::text) AS draft_count, count(*) FILTER (WHERE p.status = 'pending_approval'::text) AS pending_approval_count, count(*) FILTER (WHERE p.status = 'approved'::text) AS approved_count, count(*) FILTER (WHERE p.status = 'processing'::text) AS processing_count, count(*) FILTER (WHERE p.status = 'completed'::text) AS completed_count, count(*) FILTER (WHERE p.status = 'failed'::text) AS failed_count, count(*) FILTER (WHERE p.is_cross_border = true) AS cross_border_count, count(*) FILTER (WHERE p.is_cross_border = false) AS domestic_count, sum(p.gross_amount) FILTER (WHERE p.is_cross_border = true) AS cross_border_gross_amount, sum(p.gross_amount) FILTER (WHERE p.is_cross_border = false) AS domestic_gross_amount, CASE WHEN count(*) > 0 THEN round(count(*) FILTER (WHERE p.is_cross_border = true)::numeric * 100.0 / count(*)::numeric, 2) ELSE 0::numeric END AS cross_border_ratio_percent, CASE WHEN sum(p.gross_amount) > 0::numeric THEN round((sum(p.platform_fee) + sum(p.pg_fee)) * 100.0 / sum(p.gross_amount), 2) ELSE 0::numeric END AS total_fee_rate_percent, min(p.created_at) AS first_payout_created, max(p.created_at) AS last_payout_created, count(*) FILTER (WHERE p.created_at >= (now() - '24:00:00'::interval)) AS last_24h_count, now() AS refreshed_at FROM payouts p GROUP BY (date_trunc('month'::text, p.period_start::timestamp with time zone)), p.period_label, p.period_start, p.period_end, p.pg_gateway, p.settlement_currency`
  );

export const mvSettlementRouteStatsInPrivate = privateSchema
  .materializedView("mv_settlement_route_stats", {
    settlementRoute: text("settlement_route"),
    pgGateway: paymentGateway("pg_gateway"),
    isCrossBorder: boolean("is_cross_border"),
    periodMonth: timestamp("period_month", {
      withTimezone: true,
      mode: "string",
    }),
    originCountry: text("origin_country"),
    destinationCountry: text("destination_country"),
    settlementCurrency: currency("settlement_currency"),
    totalPayouts: bigint("total_payouts", { mode: "number" }),
    uniqueMarkets: bigint("unique_markets", { mode: "number" }),
    totalGrossAmount: numeric("total_gross_amount", { mode: "number" }),
    totalPlatformFee: numeric("total_platform_fee", { mode: "number" }),
    totalPgFee: numeric("total_pg_fee", { mode: "number" }),
    totalExchangeFee: numeric("total_exchange_fee", { mode: "number" }),
    totalNetAmount: numeric("total_net_amount", { mode: "number" }),
    avgGrossAmount: numeric("avg_gross_amount", { mode: "number" }),
    avgNetAmount: numeric("avg_net_amount", { mode: "number" }),
    avgExchangeFee: numeric("avg_exchange_fee", { mode: "number" }),
    successRatePercent: numeric("success_rate_percent", { mode: "number" }),
    exchangeFeeRatePercent: numeric("exchange_fee_rate_percent", {
      mode: "number",
    }),
    completedCount: bigint("completed_count", { mode: "number" }),
    failedCount: bigint("failed_count", { mode: "number" }),
    processingCount: bigint("processing_count", { mode: "number" }),
    firstPayoutCreated: timestamp("first_payout_created", {
      withTimezone: true,
      mode: "string",
    }),
    lastPayoutCreated: timestamp("last_payout_created", {
      withTimezone: true,
      mode: "string",
    }),
    refreshedAt: timestamp("refreshed_at", {
      withTimezone: true,
      mode: "string",
    }),
  })
  .as(
    sql`SELECT p.settlement_route, p.pg_gateway, p.is_cross_border, date_trunc('month'::text, p.period_start::timestamp with time zone) AS period_month, CASE WHEN p.settlement_route ~~ 'domestic_%'::text THEN upper(SUBSTRING(p.settlement_route FROM 10)) WHEN p.settlement_route ~~ '%->%'::text THEN upper(SUBSTRING(p.settlement_route FROM 1 FOR POSITION(('->'::text) IN (p.settlement_route)) - 1)) ELSE 'UNKNOWN'::text END AS origin_country, CASE WHEN p.settlement_route ~~ 'domestic_%'::text THEN upper(SUBSTRING(p.settlement_route FROM 10)) WHEN p.settlement_route ~~ '%->%'::text THEN upper(SUBSTRING(p.settlement_route FROM POSITION(('->'::text) IN (p.settlement_route)) + 2)) ELSE 'UNKNOWN'::text END AS destination_country, p.settlement_currency, count(*) AS total_payouts, count(DISTINCT p.market_id) AS unique_markets, sum(p.gross_amount) AS total_gross_amount, sum(p.platform_fee) AS total_platform_fee, sum(p.pg_fee) AS total_pg_fee, sum(p.exchange_fee) AS total_exchange_fee, sum(p.net_amount) AS total_net_amount, avg(p.gross_amount) AS avg_gross_amount, avg(p.net_amount) AS avg_net_amount, avg(p.exchange_fee) AS avg_exchange_fee, CASE WHEN count(*) > 0 THEN round(count(*) FILTER (WHERE p.status = 'completed'::text)::numeric * 100.0 / count(*)::numeric, 2) ELSE 0::numeric END AS success_rate_percent, CASE WHEN sum(p.gross_amount) > 0::numeric THEN round(sum(p.exchange_fee) * 100.0 / sum(p.gross_amount), 2) ELSE 0::numeric END AS exchange_fee_rate_percent, count(*) FILTER (WHERE p.status = 'completed'::text) AS completed_count, count(*) FILTER (WHERE p.status = 'failed'::text) AS failed_count, count(*) FILTER (WHERE p.status = 'processing'::text) AS processing_count, min(p.created_at) AS first_payout_created, max(p.created_at) AS last_payout_created, now() AS refreshed_at FROM payouts p GROUP BY p.settlement_route, p.pg_gateway, p.is_cross_border, (date_trunc('month'::text, p.period_start::timestamp with time zone)), p.settlement_currency`
  );

export const reviewHelpfulSummaryInPrivate = privateSchema
  .materializedView("review_helpful_summary", {
    reviewId: snowflake("review_id"),
    helpfulCount: bigint("helpful_count", { mode: "number" }),
    unhelpfulCount: bigint("unhelpful_count", { mode: "number" }),
  })
  .as(
    sql`SELECT review_helpful_vote.review_id, count(*) FILTER (WHERE review_helpful_vote.helpful = true) AS helpful_count, count(*) FILTER (WHERE review_helpful_vote.helpful = false) AS unhelpful_count FROM review_helpful_vote GROUP BY review_helpful_vote.review_id`
  );

export const vCrossBorderAnalytics = pgView("v_cross_border_analytics", {
  periodMonth: timestamp("period_month", {
    withTimezone: true,
    mode: "string",
  }),
  periodLabel: text("period_label"),
  settlementRoute: text("settlement_route"),
  pgGateway: paymentGateway("pg_gateway"),
  originCountry: text("origin_country"),
  destinationCountry: text("destination_country"),
  settlementCurrency: currency("settlement_currency"),
  totalPayouts: bigint("total_payouts", { mode: "number" }),
  crossBorderPayouts: bigint("cross_border_payouts", { mode: "number" }),
  domesticPayouts: bigint("domestic_payouts", { mode: "number" }),
  totalGrossAmount: numeric("total_gross_amount", { mode: "number" }),
  crossBorderGrossAmount: numeric("cross_border_gross_amount", {
    mode: "number",
  }),
  domesticGrossAmount: numeric("domestic_gross_amount", { mode: "number" }),
  totalExchangeFee: numeric("total_exchange_fee", { mode: "number" }),
  avgCrossBorderExchangeFee: numeric("avg_cross_border_exchange_fee", {
    mode: "number",
  }),
  avgExchangeRate: numeric("avg_exchange_rate", { mode: "number" }),
  avgRemittanceFx: numeric("avg_remittance_fx", { mode: "number" }),
  crossBorderRatioPercent: numeric("cross_border_ratio_percent", {
    mode: "number",
  }),
  exchangeFeeRatePercent: numeric("exchange_fee_rate_percent", {
    mode: "number",
  }),
  crossBorderSuccessRatePercent: numeric("cross_border_success_rate_percent", {
    mode: "number",
  }),
  avgCrossBorderProcessingHours: numeric("avg_cross_border_processing_hours", {
    mode: "number",
  }),
  avgDomesticProcessingHours: numeric("avg_domestic_processing_hours", {
    mode: "number",
  }),
  firstPayoutCreated: timestamp("first_payout_created", {
    withTimezone: true,
    mode: "string",
  }),
  lastPayoutCreated: timestamp("last_payout_created", {
    withTimezone: true,
    mode: "string",
  }),
  refreshedAt: timestamp("refreshed_at", {
    withTimezone: true,
    mode: "string",
  }),
}).as(
  sql`SELECT date_trunc('month'::text, p.period_start::timestamp with time zone) AS period_month, p.period_label, p.settlement_route, p.pg_gateway, CASE WHEN p.settlement_route ~~ '%->%'::text THEN upper(SUBSTRING(p.settlement_route FROM 1 FOR POSITION(('->'::text) IN (p.settlement_route)) - 1)) ELSE 'DOMESTIC'::text END AS origin_country, CASE WHEN p.settlement_route ~~ '%->%'::text THEN upper(SUBSTRING(p.settlement_route FROM POSITION(('->'::text) IN (p.settlement_route)) + 2)) ELSE 'DOMESTIC'::text END AS destination_country, p.settlement_currency, count(*) AS total_payouts, count(*) FILTER (WHERE p.is_cross_border = true) AS cross_border_payouts, count(*) FILTER (WHERE p.is_cross_border = false) AS domestic_payouts, sum(p.gross_amount) AS total_gross_amount, sum(p.gross_amount) FILTER (WHERE p.is_cross_border = true) AS cross_border_gross_amount, sum(p.gross_amount) FILTER (WHERE p.is_cross_border = false) AS domestic_gross_amount, sum(p.exchange_fee) AS total_exchange_fee, avg(p.exchange_fee) FILTER (WHERE p.is_cross_border = true) AS avg_cross_border_exchange_fee, avg(p.exchange_rate) FILTER (WHERE p.exchange_rate IS NOT NULL) AS avg_exchange_rate, avg(p.remittance_fx) FILTER (WHERE p.remittance_fx IS NOT NULL) AS avg_remittance_fx, CASE WHEN count(*) > 0 THEN round(count(*) FILTER (WHERE p.is_cross_border = true)::numeric * 100.0 / count(*)::numeric, 2) ELSE 0::numeric END AS cross_border_ratio_percent, CASE WHEN sum(p.gross_amount) FILTER (WHERE p.is_cross_border = true) > 0::numeric THEN round(sum(p.exchange_fee) * 100.0 / sum(p.gross_amount) FILTER (WHERE p.is_cross_border = true), 2) ELSE 0::numeric END AS exchange_fee_rate_percent, CASE WHEN count(*) FILTER (WHERE p.is_cross_border = true) > 0 THEN round(count(*) FILTER (WHERE p.is_cross_border = true AND p.status = 'completed'::text)::numeric * 100.0 / count(*) FILTER (WHERE p.is_cross_border = true)::numeric, 2) ELSE 0::numeric END AS cross_border_success_rate_percent, avg(EXTRACT(epoch FROM p.processed_at - p.created_at) / 3600::numeric) FILTER (WHERE p.processed_at IS NOT NULL AND p.is_cross_border = true) AS avg_cross_border_processing_hours, avg(EXTRACT(epoch FROM p.processed_at - p.created_at) / 3600::numeric) FILTER (WHERE p.processed_at IS NOT NULL AND p.is_cross_border = false) AS avg_domestic_processing_hours, min(p.created_at) AS first_payout_created, max(p.created_at) AS last_payout_created, now() AS refreshed_at FROM payouts p WHERE p.created_at >= (now() - '1 year'::interval) GROUP BY (date_trunc('month'::text, p.period_start::timestamp with time zone)), p.period_label, p.settlement_route, p.pg_gateway, p.settlement_currency`
);

export const vMarketFollowerStats = pgView("v_market_follower_stats", {
  marketId: snowflake("market_id"),
  marketTag: text("market_tag"),
  marketEnName: text("market_en_name"),
  marketCountry: country("market_country"),
  totalFollowers: bigint("total_followers", { mode: "number" }),
  newFollowers30D: bigint("new_followers_30d", { mode: "number" }),
  newFollowers7D: bigint("new_followers_7d", { mode: "number" }),
  newFollowers1D: bigint("new_followers_1d", { mode: "number" }),
  lastFollowedAt: timestamp("last_followed_at", {
    withTimezone: true,
    mode: "string",
  }),
  firstFollowedAt: timestamp("first_followed_at", {
    withTimezone: true,
    mode: "string",
  }),
}).as(
  sql`SELECT m.id AS market_id, m.tag AS market_tag, m.en_name AS market_en_name, m.country AS market_country, count(mf.id) AS total_followers, count(mf.id) FILTER (WHERE mf.created_at >= (now() - '30 days'::interval)) AS new_followers_30d, count(mf.id) FILTER (WHERE mf.created_at >= (now() - '7 days'::interval)) AS new_followers_7d, count(mf.id) FILTER (WHERE mf.created_at >= (now() - '1 day'::interval)) AS new_followers_1d, max(mf.created_at) AS last_followed_at, min(mf.created_at) AS first_followed_at FROM markets m LEFT JOIN market_followers mf ON mf.market_id = m.id GROUP BY m.id, m.tag, m.en_name, m.country`
);

export const vMarketFollowersDetail = pgView("v_market_followers_detail", {
  id: bigint({ mode: "number" }),
  marketId: snowflake("market_id"),
  customerId: uuid("customer_id"),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" }),
  marketTag: text("market_tag"),
  marketEnName: text("market_en_name"),
  marketCountry: country("market_country"),
  customerIdRef: uuid("customer_id_ref"),
  customerJoinedAt: timestamp("customer_joined_at", {
    withTimezone: true,
    mode: "string",
  }),
}).as(
  sql`SELECT mf.id, mf.market_id, mf.customer_id, mf.created_at, m.tag AS market_tag, m.en_name AS market_en_name, m.country AS market_country, c.id AS customer_id_ref, c.created_at AS customer_joined_at FROM market_followers mf JOIN markets m ON m.id = mf.market_id JOIN customers c ON c.id = mf.customer_id`
);

export const vMarketSettlementDashboard = pgView("v_market_settlement_dashboard", {
  marketId: snowflake("market_id"),
  marketName: text("market_name"),
  marketCountry: country("market_country"),
  marketStatus: text("market_status"),
  minimumPayoutAmount: numeric("minimum_payout_amount", {
    precision: 15,
    scale: 2,
  }),
  preferredCurrency: currency("preferred_currency"),
  settlementVerificationStatus: text("settlement_verification_status"),
  totalPayouts: bigint("total_payouts", { mode: "number" }),
  totalGrossAmount: numeric("total_gross_amount", { mode: "number" }),
  totalNetAmount: numeric("total_net_amount", { mode: "number" }),
  totalPlatformFee: numeric("total_platform_fee", { mode: "number" }),
  totalPgFee: numeric("total_pg_fee", { mode: "number" }),
  totalExchangeFee: numeric("total_exchange_fee", { mode: "number" }),
  last3MPayouts: bigint("last_3m_payouts", { mode: "number" }),
  last3MNetAmount: numeric("last_3m_net_amount", { mode: "number" }),
  last30DPayouts: bigint("last_30d_payouts", { mode: "number" }),
  last30DNetAmount: numeric("last_30d_net_amount", { mode: "number" }),
  draftPayouts: bigint("draft_payouts", { mode: "number" }),
  pendingPayouts: bigint("pending_payouts", { mode: "number" }),
  approvedPayouts: bigint("approved_payouts", { mode: "number" }),
  processingPayouts: bigint("processing_payouts", { mode: "number" }),
  completedPayouts: bigint("completed_payouts", { mode: "number" }),
  failedPayouts: bigint("failed_payouts", { mode: "number" }),
  crossBorderPayouts: bigint("cross_border_payouts", { mode: "number" }),
  crossBorderNetAmount: numeric("cross_border_net_amount", {
    mode: "number",
  }),
  avgPayoutAmount: numeric("avg_payout_amount", { mode: "number" }),
  lastPayoutCreated: timestamp("last_payout_created", {
    withTimezone: true,
    mode: "string",
  }),
  lastPayoutProcessed: timestamp("last_payout_processed", {
    withTimezone: true,
    mode: "string",
  }),
  nextPayoutDate: timestamp("next_payout_date", {
    withTimezone: true,
    mode: "string",
  }),
  canPayout: boolean("can_payout"),
  marketCreatedAt: timestamp("market_created_at", {
    withTimezone: true,
    mode: "string",
  }),
  refreshedAt: timestamp("refreshed_at", {
    withTimezone: true,
    mode: "string",
  }),
}).as(
  sql`SELECT m.id AS market_id, m.en_name AS market_name, m.country AS market_country, ms.status AS market_status, ms.minimum_payout_amount, ms.currency AS preferred_currency, ms.verification_status AS settlement_verification_status, count(p.id) AS total_payouts, sum(p.gross_amount) AS total_gross_amount, sum(p.net_amount) AS total_net_amount, sum(p.platform_fee) AS total_platform_fee, sum(p.pg_fee) AS total_pg_fee, sum(p.exchange_fee) AS total_exchange_fee, count(p.id) FILTER (WHERE p.created_at >= (now() - '3 mons'::interval)) AS last_3m_payouts, sum(p.net_amount) FILTER (WHERE p.created_at >= (now() - '3 mons'::interval)) AS last_3m_net_amount, count(p.id) FILTER (WHERE p.created_at >= (now() - '30 days'::interval)) AS last_30d_payouts, sum(p.net_amount) FILTER (WHERE p.created_at >= (now() - '30 days'::interval)) AS last_30d_net_amount, count(p.id) FILTER (WHERE p.status = 'draft'::text) AS draft_payouts, count(p.id) FILTER (WHERE p.status = 'pending_approval'::text) AS pending_payouts, count(p.id) FILTER (WHERE p.status = 'approved'::text) AS approved_payouts, count(p.id) FILTER (WHERE p.status = 'processing'::text) AS processing_payouts, count(p.id) FILTER (WHERE p.status = 'completed'::text) AS completed_payouts, count(p.id) FILTER (WHERE p.status = 'failed'::text) AS failed_payouts, count(p.id) FILTER (WHERE p.is_cross_border = true) AS cross_border_payouts, sum(p.net_amount) FILTER (WHERE p.is_cross_border = true) AS cross_border_net_amount, avg(p.net_amount) AS avg_payout_amount, max(p.created_at) AS last_payout_created, max(p.processed_at) AS last_payout_processed, CASE WHEN EXTRACT(day FROM now()) <= 15::numeric THEN date_trunc('month'::text, now()) + '24 days'::interval ELSE date_trunc('month'::text, now() + '1 mon'::interval) + '9 days'::interval END AS next_payout_date, CASE WHEN ms.status = 'active'::text AND ms.verification_status = 'verified'::text THEN true ELSE false END AS can_payout, m.created_at AS market_created_at, now() AS refreshed_at FROM markets m LEFT JOIN market_settlements ms ON ms.market_id = m.id LEFT JOIN payouts p ON p.market_id = m.id WHERE COALESCE(ms.status, 'active'::text) <> 'suspended'::text GROUP BY m.id, m.en_name, m.country, ms.status, ms.minimum_payout_amount, ms.currency, ms.verification_status, m.created_at`
);

export const vSettlementDashboard = pgView("v_settlement_dashboard", {
  todayPayouts: bigint("today_payouts", { mode: "number" }),
  todayNetAmount: numeric("today_net_amount", { mode: "number" }),
  thisWeekPayouts: bigint("this_week_payouts", { mode: "number" }),
  thisWeekNetAmount: numeric("this_week_net_amount", { mode: "number" }),
  thisMonthPayouts: bigint("this_month_payouts", { mode: "number" }),
  thisMonthNetAmount: numeric("this_month_net_amount", { mode: "number" }),
  draftPayouts: bigint("draft_payouts", { mode: "number" }),
  pendingApprovalPayouts: bigint("pending_approval_payouts", {
    mode: "number",
  }),
  approvedPayouts: bigint("approved_payouts", { mode: "number" }),
  processingPayouts: bigint("processing_payouts", { mode: "number" }),
  completedPayouts: bigint("completed_payouts", { mode: "number" }),
  failedPayouts: bigint("failed_payouts", { mode: "number" }),
  pendingNetAmount: numeric("pending_net_amount", { mode: "number" }),
  completedNetAmount: numeric("completed_net_amount", { mode: "number" }),
  crossBorderPayouts: bigint("cross_border_payouts", { mode: "number" }),
  crossBorderNetAmount: numeric("cross_border_net_amount", { mode: "number" }),
  megapayPayouts: bigint("megapay_payouts", { mode: "number" }),
  tossPayouts: bigint("toss_payouts", { mode: "number" }),
  megapayNetAmount: numeric("megapay_net_amount", { mode: "number" }),
  tossNetAmount: numeric("toss_net_amount", { mode: "number" }),
  vndNetAmount: numeric("vnd_net_amount", { mode: "number" }),
  krwNetAmount: numeric("krw_net_amount", { mode: "number" }),
  usdNetAmount: numeric("usd_net_amount", { mode: "number" }),
  avgPayoutAmount: numeric("avg_payout_amount", { mode: "number" }),
  avgCrossBorderExchangeFee: numeric("avg_cross_border_exchange_fee", {
    mode: "number",
  }),
  lastPayoutCreated: timestamp("last_payout_created", {
    withTimezone: true,
    mode: "string",
  }),
  lastPayoutProcessed: timestamp("last_payout_processed", {
    withTimezone: true,
    mode: "string",
  }),
  totalMarkets: bigint("total_markets", { mode: "number" }),
  todayActiveMarkets: bigint("today_active_markets", { mode: "number" }),
  refreshedAt: timestamp("refreshed_at", {
    withTimezone: true,
    mode: "string",
  }),
}).as(
  sql`SELECT count(*) FILTER (WHERE p.created_at >= CURRENT_DATE) AS today_payouts, sum(p.net_amount) FILTER (WHERE p.created_at >= CURRENT_DATE) AS today_net_amount, count(*) FILTER (WHERE p.created_at >= date_trunc('week'::text, now())) AS this_week_payouts, sum(p.net_amount) FILTER (WHERE p.created_at >= date_trunc('week'::text, now())) AS this_week_net_amount, count(*) FILTER (WHERE p.created_at >= date_trunc('month'::text, now())) AS this_month_payouts, sum(p.net_amount) FILTER (WHERE p.created_at >= date_trunc('month'::text, now())) AS this_month_net_amount, count(*) FILTER (WHERE p.status = 'draft'::text) AS draft_payouts, count(*) FILTER (WHERE p.status = 'pending_approval'::text) AS pending_approval_payouts, count(*) FILTER (WHERE p.status = 'approved'::text) AS approved_payouts, count(*) FILTER (WHERE p.status = 'processing'::text) AS processing_payouts, count(*) FILTER (WHERE p.status = 'completed'::text) AS completed_payouts, count(*) FILTER (WHERE p.status = 'failed'::text) AS failed_payouts, sum(p.net_amount) FILTER (WHERE p.status = ANY (ARRAY['draft'::text, 'pending_approval'::text, 'approved'::text])) AS pending_net_amount, sum(p.net_amount) FILTER (WHERE p.status = 'completed'::text) AS completed_net_amount, count(*) FILTER (WHERE p.is_cross_border = true) AS cross_border_payouts, sum(p.net_amount) FILTER (WHERE p.is_cross_border = true) AS cross_border_net_amount, count(*) FILTER (WHERE p.pg_gateway = 'megapay'::payment_gateway) AS megapay_payouts, count(*) FILTER (WHERE p.pg_gateway = 'toss'::payment_gateway) AS toss_payouts, sum(p.net_amount) FILTER (WHERE p.pg_gateway = 'megapay'::payment_gateway) AS megapay_net_amount, sum(p.net_amount) FILTER (WHERE p.pg_gateway = 'toss'::payment_gateway) AS toss_net_amount, sum(p.net_amount) FILTER (WHERE p.settlement_currency = 'VND'::currency) AS vnd_net_amount, sum(p.net_amount) FILTER (WHERE p.settlement_currency = 'KRW'::currency) AS krw_net_amount, sum(p.net_amount) FILTER (WHERE p.settlement_currency = 'USD'::currency) AS usd_net_amount, avg(p.net_amount) AS avg_payout_amount, avg(p.exchange_fee) FILTER (WHERE p.is_cross_border = true) AS avg_cross_border_exchange_fee, max(p.created_at) AS last_payout_created, max(p.processed_at) AS last_payout_processed, count(DISTINCT p.market_id) AS total_markets, count(DISTINCT p.market_id) FILTER (WHERE p.created_at >= CURRENT_DATE) AS today_active_markets, now() AS refreshed_at FROM payouts p WHERE p.created_at >= (now() - '6 mons'::interval)`
);

export const productRatingsWithDistributionInPrivate = privateSchema
  .materializedView("product_ratings_with_distribution", {
    productId: snowflake("product_id"),
    reviewCount: bigint("review_count", { mode: "number" }),
    avgRating: numeric("avg_rating", { mode: "number" }),
    minRating: numeric("min_rating", { mode: "number" }),
    maxRating: numeric("max_rating", { mode: "number" }),
    ratingDistribution: jsonb("rating_distribution"),
    lastUpdated: timestamp("last_updated", {
      withTimezone: true,
      mode: "string",
    }),
  })
  .as(
    sql`SELECT r.product_id, count(*) AS review_count, round(avg(r.rating), 2) AS avg_rating, min(r.rating) AS min_rating, max(r.rating) AS max_rating, jsonb_build_object('1', count(*) FILTER (WHERE r.rating = 1::numeric), '2', count(*) FILTER (WHERE r.rating = 2::numeric), '3', count(*) FILTER (WHERE r.rating = 3::numeric), '4', count(*) FILTER (WHERE r.rating = 4::numeric), '5', count(*) FILTER (WHERE r.rating = 5::numeric)) AS rating_distribution, now() AS last_updated FROM reviews r WHERE r.is_hidden = false GROUP BY r.product_id`
  );

export const productWishCounts = pgView("product_wish_counts", {
  productId: snowflake("product_id"),
  productName: text("product_name"),
  marketId: snowflake("market_id"),
  wishCount: bigint("wish_count", { mode: "number" }),
  lastUpdated: timestamp("last_updated", {
    withTimezone: true,
    mode: "string",
  }),
}).as(
  sql`SELECT p.id AS product_id, p.display_name AS product_name, p.market_id, COALESCE(count(w.id), 0::bigint) AS wish_count, now() AS last_updated FROM products p LEFT JOIN wishlist w ON p.id = w.product_id GROUP BY p.id, p.display_name, p.market_id`
);

export const mvProductWishTrendsInPrivate = privateSchema
  .materializedView("mv_product_wish_trends", {
    marketId: snowflake("market_id"),
    marketTag: text("market_tag"),
    marketName: text("market_name"),
    productId: snowflake("product_id"),
    productName: text("product_name"),
    wishDate: date("wish_date"),
    dailyWishes: bigint("daily_wishes", { mode: "number" }),
    cumulativeWishes: bigint("cumulative_wishes", { mode: "number" }),
  })
  .as(
    sql`SELECT p.market_id, m.tag AS market_tag, m.en_name AS market_name, w.product_id, p.display_name AS product_name, date(w.created_at) AS wish_date, count(*) AS daily_wishes, sum(count(*)) OVER (PARTITION BY w.product_id ORDER BY (date(w.created_at)) ROWS UNBOUNDED PRECEDING)::bigint AS cumulative_wishes FROM wishlist w JOIN products p ON w.product_id = p.id JOIN markets m ON p.market_id = m.id GROUP BY p.market_id, m.tag, m.en_name, w.product_id, p.display_name, (date(w.created_at)) UNION ALL SELECT p.market_id, m.tag AS market_tag, m.en_name AS market_name, p.id AS product_id, p.display_name AS product_name, CURRENT_DATE AS wish_date, 0 AS daily_wishes, 0::bigint AS cumulative_wishes FROM products p JOIN markets m ON p.market_id = m.id WHERE NOT (EXISTS ( SELECT 1 FROM wishlist w2 WHERE w2.product_id = p.id)) ORDER BY 1, 4, 6`
  );

export const mvMarketFollowTrendsInPrivate = privateSchema
  .materializedView("mv_market_follow_trends", {
    marketId: snowflake("market_id"),
    marketTag: text("market_tag"),
    marketName: text("market_name"),
    followDate: date("follow_date"),
    dailyFollows: bigint("daily_follows", { mode: "number" }),
    cumulativeFollows: bigint("cumulative_follows", { mode: "number" }),
  })
  .as(
    sql`SELECT mf.market_id, m.tag AS market_tag, m.en_name AS market_name, date(mf.created_at) AS follow_date, count(*) AS daily_follows, sum(count(*)) OVER (PARTITION BY mf.market_id ORDER BY (date(mf.created_at)) ROWS UNBOUNDED PRECEDING)::bigint AS cumulative_follows FROM market_followers mf JOIN markets m ON mf.market_id = m.id GROUP BY mf.market_id, m.tag, m.en_name, (date(mf.created_at)) UNION ALL SELECT m.id AS market_id, m.tag AS market_tag, m.en_name AS market_name, CURRENT_DATE AS follow_date, 0 AS daily_follows, 0::bigint AS cumulative_follows FROM markets m WHERE NOT (EXISTS ( SELECT 1 FROM market_followers mf2 WHERE mf2.market_id = m.id)) ORDER BY 1, 4`
  );

export const marketAnalyticsScoresInPrivate = privateSchema
  .materializedView("market_analytics_scores", {
    marketId: snowflake("market_id"),
    normalizedScore: doublePrecision("normalized_score"),
    lastUpdated: timestamp("last_updated", {
      withTimezone: true,
      mode: "string",
    }),
  })
  .as(
    sql`SELECT p.market_id, avg(pas.normalized_score) AS normalized_score, now() AS last_updated FROM private.product_analytics_scores pas JOIN products p ON pas.product_id = p.id GROUP BY p.market_id`
  );

export const productAnalyticsScores = pgView("product_analytics_scores", {
  productId: snowflake("product_id"),
  normalizedScore: doublePrecision("normalized_score"),
  lastUpdated: timestamp("last_updated", {
    withTimezone: true,
    mode: "string",
  }),
}).as(
  sql`SELECT product_analytics_scores.product_id, product_analytics_scores.normalized_score, product_analytics_scores.last_updated FROM private.product_analytics_scores`
);

export const marketFollowCounts = pgView("market_follow_counts", {
  marketId: snowflake("market_id"),
  marketTag: text("market_tag"),
  marketName: text("market_name"),
  followCount: bigint("follow_count", { mode: "number" }),
  lastUpdated: timestamp("last_updated", {
    withTimezone: true,
    mode: "string",
  }),
}).as(
  sql`SELECT DISTINCT ON (r.market_id) r.market_id, r.market_tag, r.market_name, r.follow_count, r.last_updated FROM private.market_follow_counts r ORDER BY r.market_id, r.last_updated DESC`
);

export const productRatingsView = pgView("product_ratings_view", {
  productId: snowflake("product_id"),
  reviewCount: bigint("review_count", { mode: "number" }),
  avgRating: numeric("avg_rating", { mode: "number" }),
  minRating: numeric("min_rating", { mode: "number" }),
  maxRating: numeric("max_rating", { mode: "number" }),
  lastUpdated: timestamp("last_updated", {
    withTimezone: true,
    mode: "string",
  }),
  ratingDistribution: jsonb("rating_distribution"),
}).as(
  sql`SELECT DISTINCT ON (r.product_id) r.product_id, r.review_count, r.avg_rating, r.min_rating, r.max_rating, r.last_updated, r.rating_distribution FROM private.product_ratings_with_distribution r ORDER BY r.product_id, r.last_updated DESC`
);

export const marketRatingsInPrivate = privateSchema
  .materializedView("market_ratings", {
    marketId: snowflake("market_id"),
    ratedProductsCount: bigint("rated_products_count", { mode: "number" }),
    avgRating: numeric("avg_rating", { mode: "number" }),
    minProductRating: numeric("min_product_rating", { mode: "number" }),
    maxProductRating: numeric("max_product_rating", { mode: "number" }),
    totalReviews: numeric("total_reviews", { mode: "number" }),
    lastUpdated: timestamp("last_updated", {
      withTimezone: true,
      mode: "string",
    }),
  })
  .as(
    sql`SELECT p.market_id, count(DISTINCT pr.product_id) AS rated_products_count, round(avg(pr.avg_rating), 2) AS avg_rating, min(pr.avg_rating) AS min_product_rating, max(pr.avg_rating) AS max_product_rating, sum(pr.review_count) AS total_reviews, now() AS last_updated FROM private.product_ratings_with_distribution pr JOIN products p ON pr.product_id = p.id GROUP BY p.market_id`
  );

export const productWishTrendsInPrivate = privateSchema
  .view("product_wish_trends", {
    marketId: snowflake("market_id"),
    marketTag: text("market_tag"),
    marketName: text("market_name"),
    productId: snowflake("product_id"),
    productName: text("product_name"),
    wishDate: date("wish_date"),
    dailyWishes: bigint("daily_wishes", { mode: "number" }),
    cumulativeWishes: bigint("cumulative_wishes", { mode: "number" }),
  })
  .as(
    sql`SELECT mv_product_wish_trends.market_id, mv_product_wish_trends.market_tag, mv_product_wish_trends.market_name, mv_product_wish_trends.product_id, mv_product_wish_trends.product_name, mv_product_wish_trends.wish_date, mv_product_wish_trends.daily_wishes, mv_product_wish_trends.cumulative_wishes FROM private.mv_product_wish_trends`
  );

export const marketFollowTrendsInPrivate = privateSchema
  .view("market_follow_trends", {
    marketId: snowflake("market_id"),
    marketTag: text("market_tag"),
    marketName: text("market_name"),
    followDate: date("follow_date"),
    dailyFollows: bigint("daily_follows", { mode: "number" }),
    cumulativeFollows: bigint("cumulative_follows", { mode: "number" }),
  })
  .as(
    sql`SELECT mv_market_follow_trends.market_id, mv_market_follow_trends.market_tag, mv_market_follow_trends.market_name, mv_market_follow_trends.follow_date, mv_market_follow_trends.daily_follows, mv_market_follow_trends.cumulative_follows FROM private.mv_market_follow_trends`
  );

export const marketAnalyticsScores = pgView("market_analytics_scores", {
  marketId: snowflake("market_id"),
  normalizedScore: doublePrecision("normalized_score"),
  lastUpdated: timestamp("last_updated", {
    withTimezone: true,
    mode: "string",
  }),
}).as(
  sql`SELECT market_analytics_scores.market_id, market_analytics_scores.normalized_score, market_analytics_scores.last_updated FROM private.market_analytics_scores`
);

export const marketRatingsView = pgView("market_ratings_view", {
  marketId: snowflake("market_id"),
  ratedProductsCount: bigint("rated_products_count", { mode: "number" }),
  avgRating: numeric("avg_rating", { mode: "number" }),
  minProductRating: numeric("min_product_rating", { mode: "number" }),
  maxProductRating: numeric("max_product_rating", { mode: "number" }),
  totalReviews: numeric("total_reviews", { mode: "number" }),
  lastUpdated: timestamp("last_updated", {
    withTimezone: true,
    mode: "string",
  }),
}).as(
  sql`SELECT DISTINCT ON (r.market_id) r.market_id, r.rated_products_count, r.avg_rating, r.min_product_rating, r.max_product_rating, r.total_reviews, r.last_updated FROM private.market_ratings r ORDER BY r.market_id, r.last_updated DESC`
);
