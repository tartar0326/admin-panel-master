CREATE SCHEMA "auth";
--> statement-breakpoint
CREATE SCHEMA "private";
--> statement-breakpoint
CREATE TYPE "public"."user_points_change_reason" AS ENUM('purchase', 'reserve', 'release', 'redeem', 'promotion', 'adjustment', 'expire');--> statement-breakpoint
CREATE TYPE "public"."user_points_reservation_status" AS ENUM('reserved', 'confirmed', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."app_role" AS ENUM('customer', 'seller', 'admin', 'manager');--> statement-breakpoint
CREATE TYPE "public"."country" AS ENUM('VN', 'KR', 'US', 'JP', 'CN');--> statement-breakpoint
CREATE TYPE "public"."currency" AS ENUM('VND', 'KRW', 'USD', 'JPY', 'CNY');--> statement-breakpoint
CREATE TYPE "public"."language" AS ENUM('vi', 'ko', 'en', 'ja', 'zh', 'aa');--> statement-breakpoint
CREATE TYPE "public"."ad_campaign_status" AS ENUM('scheduled', 'active', 'paused', 'completed');--> statement-breakpoint
CREATE TYPE "public"."ad_campaign_strategy" AS ENUM('ai_auto_optimization');--> statement-breakpoint
CREATE TYPE "public"."ad_device_type" AS ENUM('mobile', 'tablet', 'desktop');--> statement-breakpoint
CREATE TYPE "public"."ad_event_type" AS ENUM('impression', 'click', 'favorite', 'cart_add', 'market_follow');--> statement-breakpoint
CREATE TYPE "public"."ad_payment_method" AS ENUM('card', 'bank_transfer', 'wallet');--> statement-breakpoint
CREATE TYPE "public"."ad_payment_provider" AS ENUM('tosspayments');--> statement-breakpoint
CREATE TYPE "public"."ad_payment_status" AS ENUM('pending', 'completed', 'failed', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."ad_transaction_type" AS ENUM('charge', 'spend', 'refund', 'bonus', 'adjustment');--> statement-breakpoint
CREATE TYPE "public"."inquiry_status" AS ENUM('PENDING', 'IN_PROGRESS', 'RESOLVED', 'CLOSED');--> statement-breakpoint
CREATE TYPE "public"."market_status" AS ENUM('pending_verification', 'verified');--> statement-breakpoint
CREATE TYPE "public"."market_type" AS ENUM('fashion_individual', 'fashion_brand', 'beauty_brand');--> statement-breakpoint
CREATE TYPE "public"."order_product_status" AS ENUM('pending', 'confirmed', 'preparing', 'shipped', 'delivered', 'cancel_requested', 'cancelled', 'completed', 'return_requested', 'returned', 'partially_refunded', 'refunded', 'refund_requested');--> statement-breakpoint
CREATE TYPE "public"."order_status" AS ENUM('pending', 'confirmed', 'ended');--> statement-breakpoint
CREATE TYPE "public"."payment_gateway" AS ENUM('megapay', 'inicis', 'toss');--> statement-breakpoint
CREATE TYPE "public"."payment_status" AS ENUM('pending', 'paid', 'failed', 'cancelled', 'partially_refunded', 'refunded');--> statement-breakpoint
CREATE TYPE "public"."platforms" AS ENUM('ios', 'android');--> statement-breakpoint
CREATE TYPE "public"."refund_request_status" AS ENUM('requested', 'auto_approved', 'approved', 'rejected', 'canceled');--> statement-breakpoint
CREATE TYPE "public"."refund_request_type" AS ENUM('immediate_cancel', 'cancel_before_shipment', 'cancel_after_shipment');--> statement-breakpoint
CREATE TYPE "public"."refund_status" AS ENUM('pending', 'processing', 'succeeded', 'failed');--> statement-breakpoint
CREATE TYPE "public"."review_report_reason" AS ENUM('spam', 'abusive', 'false_info', 'other');--> statement-breakpoint
CREATE TYPE "public"."rounding_mode" AS ENUM('round', 'floor', 'ceil');--> statement-breakpoint
CREATE TYPE "public"."shipping_status" AS ENUM('pending', 'departed_from_seller', 'arrived_in_dep_storage', 'departed_to_arr_storage', 'arrived_in_arr_storage', 'departed_to_customer', 'handed_to_customer', 'returned', 'lost');--> statement-breakpoint
CREATE TABLE "user_points_ledger" (
	"id" bigint PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"points_change" integer NOT NULL,
	"reason" "user_points_change_reason" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_points_reservations" (
	"id" bigint PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"order_id" bigint NOT NULL,
	"status" "user_points_reservation_status" NOT NULL,
	"points_reserved" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_points_wallet" (
	"id" bigint PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"points_balance" integer DEFAULT 0 NOT NULL,
	"country" "country" NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_country_idx" UNIQUE("user_id","country")
);
--> statement-breakpoint
CREATE TABLE "admin_permissions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"resource" varchar(50) NOT NULL,
	"action" varchar(20) NOT NULL,
	"display_name" varchar(100) NOT NULL,
	"description" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "admin_permissions_resource_action_key" UNIQUE("resource","action")
);
--> statement-breakpoint
CREATE TABLE "admin_role_permissions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"role_id" uuid NOT NULL,
	"permission_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "admin_role_permissions_unique" UNIQUE("role_id","permission_id")
);
--> statement-breakpoint
CREATE TABLE "admin_roles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(50) NOT NULL,
	"display_name" varchar(100) NOT NULL,
	"description" text,
	"is_system" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "admin_roles_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "admin_users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" varchar(255) NOT NULL,
	"password_hash" varchar(255) NOT NULL,
	"name" varchar(100) NOT NULL,
	"role_id" uuid NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"last_login_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	CONSTRAINT "admin_users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "refer_codes" (
	"id" bigint PRIMARY KEY NOT NULL,
	"code" text NOT NULL,
	"referrer_user_id" uuid NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "refer_codes_code_unique" UNIQUE("code"),
	CONSTRAINT "refer_codes_code_format" CHECK ("refer_codes"."code" ~ '^[A-Za-z0-9]{10}$')
);
--> statement-breakpoint
CREATE TABLE "refers" (
	"id" bigint PRIMARY KEY NOT NULL,
	"referrer_user_id" uuid NOT NULL,
	"referred_user_id" uuid NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "market_fee_promotions" (
	"id" bigint PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"end_date" timestamp with time zone NOT NULL,
	"start_date" timestamp with time zone NOT NULL,
	"fee" numeric NOT NULL,
	CONSTRAINT "market_fee_promotions_fee_check" CHECK (("market_fee_promotions"."fee" >= 0 and "market_fee_promotions"."fee" <= 100)),
	CONSTRAINT "market_fee_promotions_date_check" CHECK (("market_fee_promotions"."end_date" is null or "market_fee_promotions"."start_date" < "market_fee_promotions"."end_date"))
);
--> statement-breakpoint
CREATE TABLE "splashes" (
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"from_date" timestamp with time zone,
	"to_date" timestamp with time zone,
	"image" jsonb NOT NULL,
	"is_active" boolean DEFAULT false NOT NULL,
	"country" "country",
	"id" bigint PRIMARY KEY NOT NULL,
	CONSTRAINT "splashes_date_check" CHECK ((("splashes"."from_date" is null or "splashes"."to_date" is null) or ("splashes"."from_date" is not null and "splashes"."to_date" is not null and "splashes"."to_date" > "splashes"."from_date")))
);
--> statement-breakpoint
CREATE TABLE "ad_budget_usage" (
	"id" bigint PRIMARY KEY NOT NULL,
	"campaign_id" bigint NOT NULL,
	"date" date NOT NULL,
	"daily_budget" numeric(15, 2),
	"spent" numeric(15, 2) DEFAULT '0',
	"remaining" numeric(15, 2) DEFAULT '0',
	"is_exhausted" boolean DEFAULT false,
	"exhausted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now(),
	"updated_at" timestamp with time zone DEFAULT now(),
	CONSTRAINT "ad_budget_usage_campaign_date_unique" UNIQUE("campaign_id","date")
);
--> statement-breakpoint
CREATE TABLE "ad_campaign_products" (
	"id" bigint PRIMARY KEY NOT NULL,
	"campaign_id" bigint NOT NULL,
	"product_id" bigint NOT NULL,
	"is_active" boolean DEFAULT true,
	"impressions" bigint DEFAULT 0,
	"clicks" bigint DEFAULT 0,
	"credit_spent" numeric(15, 2) DEFAULT '0',
	"revenue" numeric(15, 2) DEFAULT '0',
	"favorites" integer DEFAULT 0,
	"cart_adds" integer DEFAULT 0,
	"added_at" timestamp with time zone DEFAULT now(),
	"removed_at" timestamp with time zone,
	CONSTRAINT "ad_campaign_products_campaign_product_unique" UNIQUE("campaign_id","product_id")
);
--> statement-breakpoint
CREATE TABLE "ad_campaigns" (
	"id" bigint PRIMARY KEY NOT NULL,
	"market_id" bigint NOT NULL,
	"name" varchar(255) NOT NULL,
	"strategy" "ad_campaign_strategy" DEFAULT 'ai_auto_optimization',
	"target_country" varchar(2) NOT NULL,
	"start_date" date NOT NULL,
	"end_date" date,
	"daily_budget" numeric(15, 2),
	"is_active" boolean DEFAULT true,
	"status" "ad_campaign_status" DEFAULT 'scheduled',
	"total_impressions" bigint DEFAULT 0,
	"total_clicks" bigint DEFAULT 0,
	"total_credit_spent" numeric(15, 2) DEFAULT '0',
	"total_revenue" numeric(15, 2) DEFAULT '0',
	"total_favorites" integer DEFAULT 0,
	"total_cart_adds" integer DEFAULT 0,
	"total_market_follows" integer DEFAULT 0,
	"created_at" timestamp with time zone DEFAULT now(),
	"updated_at" timestamp with time zone DEFAULT now(),
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "ad_conversions" (
	"id" bigint PRIMARY KEY NOT NULL,
	"campaign_id" bigint NOT NULL,
	"product_id" bigint NOT NULL,
	"order_id" bigint NOT NULL,
	"order_item_id" bigint,
	"click_event_id" bigint,
	"quantity" integer NOT NULL,
	"item_price" numeric(15, 2) NOT NULL,
	"total_amount" numeric(15, 2) NOT NULL,
	"commission_rate" numeric(5, 2),
	"revenue" numeric(15, 2) NOT NULL,
	"is_refunded" boolean DEFAULT false,
	"refunded_at" timestamp with time zone,
	"converted_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "ad_credit_transactions" (
	"id" bigint PRIMARY KEY NOT NULL,
	"market_id" bigint NOT NULL,
	"type" "ad_transaction_type" NOT NULL,
	"amount" numeric(15, 2) NOT NULL,
	"balance_before" numeric(15, 2) NOT NULL,
	"balance_after" numeric(15, 2) NOT NULL,
	"reference_type" varchar(50),
	"reference_id" bigint,
	"description" text,
	"metadata" text,
	"created_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "ad_credits" (
	"id" bigint PRIMARY KEY NOT NULL,
	"market_id" bigint NOT NULL,
	"balance" numeric(15, 2) DEFAULT '0' NOT NULL,
	"total_charged" numeric(15, 2) DEFAULT '0',
	"total_spent" numeric(15, 2) DEFAULT '0',
	"updated_at" timestamp with time zone DEFAULT now(),
	CONSTRAINT "ad_credits_market_id_unique" UNIQUE("market_id")
);
--> statement-breakpoint
CREATE TABLE "ad_daily_stats" (
	"id" bigint PRIMARY KEY NOT NULL,
	"date" date NOT NULL,
	"campaign_id" bigint NOT NULL,
	"product_id" bigint,
	"impressions" bigint DEFAULT 0,
	"clicks" bigint DEFAULT 0,
	"favorites" integer DEFAULT 0,
	"cart_adds" integer DEFAULT 0,
	"market_follows" integer DEFAULT 0,
	"conversions" integer DEFAULT 0,
	"revenue" numeric(15, 2) DEFAULT '0',
	"credit_spent" numeric(15, 2) DEFAULT '0',
	"ctr" numeric(5, 2) DEFAULT '0',
	"cpc" numeric(10, 2) DEFAULT '0',
	"roas" numeric(10, 2) DEFAULT '0',
	"created_at" timestamp with time zone DEFAULT now(),
	"updated_at" timestamp with time zone DEFAULT now(),
	CONSTRAINT "ad_daily_stats_date_campaign_product_unique" UNIQUE("date","campaign_id","product_id")
);
--> statement-breakpoint
CREATE TABLE "ad_events" (
	"id" bigint,
	"campaign_id" bigint NOT NULL,
	"product_id" bigint NOT NULL,
	"event_type" "ad_event_type" NOT NULL,
	"user_id" uuid,
	"session_id" varchar(255),
	"ip_address" varchar(45),
	"user_agent" text,
	"referrer" text,
	"device_type" "ad_device_type",
	"credit_cost" numeric(10, 4) DEFAULT '0',
	"created_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "ad_payments" (
	"id" bigint PRIMARY KEY NOT NULL,
	"market_id" bigint NOT NULL,
	"transaction_id" bigint NOT NULL,
	"provider" "ad_payment_provider" DEFAULT 'tosspayments',
	"provider_payment_id" varchar(255),
	"amount" numeric(15, 2) NOT NULL,
	"currency" varchar(3) NOT NULL,
	"credit_amount" numeric(15, 2) NOT NULL,
	"bonus_credit" numeric(15, 2) DEFAULT '0',
	"payment_method" "ad_payment_method" NOT NULL,
	"payment_status" "ad_payment_status" DEFAULT 'pending',
	"card_last4" varchar(4),
	"card_type" varchar(50),
	"paid_at" timestamp with time zone,
	"failed_at" timestamp with time zone,
	"failure_reason" text,
	"created_at" timestamp with time zone DEFAULT now(),
	"updated_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "ad_credit_payments" (
	"method" text NOT NULL,
	"status" text NOT NULL,
	"credits" integer NOT NULL,
	"amount" numeric(17, 2) NOT NULL,
	"currency" "currency" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now(),
	"confirmed_at" timestamp with time zone,
	"pg_transaction_id" text,
	"id" bigint PRIMARY KEY NOT NULL,
	"market_id" bigint NOT NULL,
	CONSTRAINT "ad_credit_payments_method_check" CHECK (method = ANY (ARRAY['paypal'::text, 'inicis'::text, 'manual'::text])),
	CONSTRAINT "ad_credit_payments_status_check" CHECK (status = ANY (ARRAY['pending'::text, 'success'::text, 'failed'::text, 'cancelled'::text]))
);
--> statement-breakpoint
CREATE TABLE "auth"."audit_log_entries" (
	"instance_id" uuid,
	"id" uuid NOT NULL,
	"payload" json,
	"created_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "banners" (
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"from_date" timestamp with time zone,
	"to_date" timestamp with time zone,
	"href" text,
	"position" integer,
	"translations" jsonb,
	"image" jsonb NOT NULL,
	"is_active" boolean DEFAULT false NOT NULL,
	"country" "country",
	"id" bigint PRIMARY KEY NOT NULL
);
--> statement-breakpoint
ALTER TABLE "banners" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "bundles" (
	"id" uuid PRIMARY KEY NOT NULL,
	"platform" "platforms" NOT NULL,
	"target_app_version" text,
	"should_force_update" boolean NOT NULL,
	"enabled" boolean NOT NULL,
	"file_hash" text NOT NULL,
	"git_commit_hash" text,
	"message" text,
	"channel" text DEFAULT 'production' NOT NULL,
	"fingerprint_hash" text,
	"metadata" jsonb DEFAULT '{}'::jsonb,
	"storage_uri" text NOT NULL,
	CONSTRAINT "check_version_or_fingerprint" CHECK ((target_app_version IS NOT NULL) OR (fingerprint_hash IS NOT NULL))
);
--> statement-breakpoint
ALTER TABLE "bundles" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "campaign" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "campaign_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"name" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cart_items" (
	"customer_id" uuid NOT NULL,
	"quantity" bigint DEFAULT '1' NOT NULL,
	"addons" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"id" bigint PRIMARY KEY NOT NULL,
	"product_variant_id" bigint NOT NULL
);
--> statement-breakpoint
ALTER TABLE "cart_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "categories" (
	"tag" text NOT NULL,
	"level" integer DEFAULT 0 NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"id" bigint PRIMARY KEY NOT NULL,
	"parent" bigint,
	CONSTRAINT "categories_tag_key" UNIQUE("tag")
);
--> statement-breakpoint
ALTER TABLE "categories" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "country_currencies" (
	"country" "country" NOT NULL,
	"currency" "currency" NOT NULL,
	"id" bigint PRIMARY KEY NOT NULL,
	CONSTRAINT "country_currencies_country_currency_key" UNIQUE("country","currency")
);
--> statement-breakpoint
CREATE TABLE "coupon_analytics" (
	"event" text NOT NULL,
	"timestamp" timestamp with time zone DEFAULT now() NOT NULL,
	"device_id" text,
	"id" bigint PRIMARY KEY NOT NULL,
	"coupon_id" bigint NOT NULL,
	"market_id" bigint,
	"product_id" bigint,
	CONSTRAINT "coupon_analytics_event_check" CHECK (event = ANY (ARRAY['downloaded'::text, 'used'::text, 'expired'::text, 'applied'::text, 'created'::text]))
);
--> statement-breakpoint
ALTER TABLE "coupon_analytics" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "coupon_download_codes" (
	"id" bigint PRIMARY KEY NOT NULL,
	"code" text NOT NULL,
	"used_by" uuid,
	"is_used" boolean GENERATED ALWAYS AS ((used_by IS NOT NULL)) STORED NOT NULL,
	"is_active" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"name" text,
	"description" text,
	"start_date" timestamp with time zone NOT NULL,
	"end_date" timestamp with time zone NOT NULL,
	"coupon_id" bigint NOT NULL,
	CONSTRAINT "coupon_download_codes_code_key" UNIQUE("code"),
	CONSTRAINT "coupon_download_codes_valid_date_range_check" CHECK (end_date > start_date),
	CONSTRAINT "coupon_dl_code_upper_case_check" CHECK (code = upper(code))
);
--> statement-breakpoint
CREATE TABLE "coupons" (
	"id" bigint PRIMARY KEY NOT NULL,
	"code" text NOT NULL,
	"discount_value" numeric NOT NULL,
	"currency" "currency" DEFAULT 'VND' NOT NULL,
	"issued_by" text NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"description" text,
	"discount_type" text NOT NULL,
	"end_date" timestamp with time zone NOT NULL,
	"issue_type" text,
	"max_discount_amount" numeric,
	"min_purchase_amount" numeric DEFAULT 0,
	"name" text NOT NULL,
	"start_date" timestamp with time zone NOT NULL,
	"total_quantity" integer,
	"unlimited" boolean DEFAULT false NOT NULL,
	"downloadable_only_with_dl_code" boolean DEFAULT false NOT NULL,
	"used_quantity" integer DEFAULT 0 NOT NULL,
	"downloaded_quantity" integer DEFAULT 0 NOT NULL,
	"expire_due" integer DEFAULT 30 NOT NULL,
	"target_country" "country",
	"issued_by_market_id" bigint,
	"target_market_id" bigint,
	"target_product_ids" bigint[],
	"target_category_ids" bigint[],
	CONSTRAINT "coupons_code_key" UNIQUE("code"),
	CONSTRAINT "coupons_issued_by_check" CHECK (issued_by = ANY (ARRAY['platform'::text, 'market'::text])),
	CONSTRAINT "coupons_min_order_amount_check" CHECK (min_purchase_amount >= (0)::numeric),
	CONSTRAINT "valid_date_range" CHECK (end_date > start_date),
	CONSTRAINT "coupons_dl_code_check" CHECK (NOT ((issued_by = 'market'::text) AND (downloadable_only_with_dl_code = true))),
	CONSTRAINT "coupons_code_upper_case_check" CHECK (code = upper(code)),
	CONSTRAINT "coupons_discount_type_check" CHECK (discount_type = ANY (ARRAY['percentage'::text, 'exact'::text])),
	CONSTRAINT "coupons_discount_value_check" CHECK (((discount_type = 'percentage'::text) AND (discount_value > (0)::numeric) AND (discount_value <= (100)::numeric)) OR ((discount_type = 'exact'::text) AND (discount_value > (0)::numeric))),
	CONSTRAINT "coupons_max_discount_amount_check" CHECK ((max_discount_amount IS NULL) OR (max_discount_amount > (0)::numeric)),
	CONSTRAINT "coupons_quantity_check" CHECK (((unlimited = true) AND (total_quantity IS NULL)) OR ((unlimited = false) AND (total_quantity > 0))),
	CONSTRAINT "coupons_used_quantity_check" CHECK (used_quantity >= 0)
);
--> statement-breakpoint
ALTER TABLE "coupons" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "coupons_downloads" (
	"customer_id" uuid NOT NULL,
	"downloaded_at" timestamp with time zone DEFAULT now(),
	"used_at" timestamp with time zone,
	"start_date" timestamp with time zone,
	"end_date" timestamp with time zone,
	"dl_code_id" bigint,
	"coupon_id" bigint NOT NULL,
	"id" bigint PRIMARY KEY NOT NULL
);
--> statement-breakpoint
ALTER TABLE "coupons_downloads" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "currency_rounding_rule" (
	"target_currency" "currency" NOT NULL,
	"mode" "rounding_mode" DEFAULT 'floor' NOT NULL,
	"precision" smallint DEFAULT 0 NOT NULL,
	"id" bigint PRIMARY KEY NOT NULL,
	CONSTRAINT "currency_rounding_rule_target_currency_key" UNIQUE("target_currency")
);
--> statement-breakpoint
ALTER TABLE "currency_rounding_rule" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "customer_address" (
	"display_name" text NOT NULL,
	"customer_id" uuid NOT NULL,
	"address" text NOT NULL,
	"detailed_address" text NOT NULL,
	"country" "country" NOT NULL,
	"vn_internal_mapping_id" bigint,
	"zip_code" text,
	"is_default" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"phone" text NOT NULL,
	"recipient" text NOT NULL,
	"id" bigint PRIMARY KEY NOT NULL
);
--> statement-breakpoint
ALTER TABLE "customer_address" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "customer_service_codes" (
	"id" serial PRIMARY KEY NOT NULL,
	"customer_id" uuid NOT NULL,
	"service_code" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone DEFAULT (now() + make_interval(days => 7)) NOT NULL
);
--> statement-breakpoint
ALTER TABLE "customer_service_codes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "customers" (
	"id" uuid PRIMARY KEY NOT NULL,
	"profile_image" jsonb NOT NULL,
	"description" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"display_name" text DEFAULT '' NOT NULL
);
--> statement-breakpoint
ALTER TABLE "customers" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "global_exchange_rates" (
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"from_currency" "currency" NOT NULL,
	"to_currency" "currency" NOT NULL,
	"rate" numeric NOT NULL,
	"id" bigint PRIMARY KEY NOT NULL,
	CONSTRAINT "global_exchange_rates_from_currency_to_currency_key" UNIQUE("from_currency","to_currency")
);
--> statement-breakpoint
ALTER TABLE "global_exchange_rates" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "inquiry" (
	"id" bigint PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"customer_id" uuid,
	"market_id" bigint,
	"status" "inquiry_status" DEFAULT 'PENDING' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "inquiry_message_reads" (
	"id" bigint PRIMARY KEY NOT NULL,
	"message_id" bigint NOT NULL,
	"reader_id" text NOT NULL,
	"read_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "inquiry_messages" (
	"id" bigint PRIMARY KEY NOT NULL,
	"inquiry_id" bigint NOT NULL,
	"sender_id" text NOT NULL,
	"content" text,
	"images" jsonb,
	"is_customer" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "inquiry_messages_content_or_images_check" CHECK ((content IS NOT NULL) OR (images IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "auth"."instances" (
	"id" uuid NOT NULL,
	"uuid" uuid,
	"raw_base_config" text,
	"created_at" timestamp with time zone,
	"updated_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "market_ad_credit_logs" (
	"type" text NOT NULL,
	"amount" integer NOT NULL,
	"reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"id" bigint PRIMARY KEY NOT NULL,
	"market_id" bigint NOT NULL,
	CONSTRAINT "market_ad_credit_logs_type_check" CHECK (type = ANY (ARRAY['charge'::text, 'spend'::text]))
);
--> statement-breakpoint
ALTER TABLE "market_ad_credit_logs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "market_ad_credits" (
	"credit_balance" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"market_id" bigint NOT NULL
);
--> statement-breakpoint
ALTER TABLE "market_ad_credits" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "market_address" (
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"display_name" text NOT NULL,
	"address" text NOT NULL,
	"detailed_address" text NOT NULL,
	"zip_code" text,
	"vn_internal_mapping_id" bigint,
	"id" bigint PRIMARY KEY NOT NULL,
	"market_id" bigint
);
--> statement-breakpoint
ALTER TABLE "market_address" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "market_bank_accounts" (
	"country" "country" NOT NULL,
	"currency" "currency" NOT NULL,
	"bank_name" text NOT NULL,
	"bank_code" text,
	"account_number" text NOT NULL,
	"account_holder_name" text NOT NULL,
	"verification_status" text DEFAULT 'pending',
	"is_active" boolean DEFAULT true,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"is_primary" boolean DEFAULT false NOT NULL,
	"id" bigint PRIMARY KEY NOT NULL,
	"market_id" bigint NOT NULL,
	CONSTRAINT "bank_accounts_verification_status_check" CHECK (verification_status = ANY (ARRAY['pending'::text, 'verified'::text, 'failed'::text])),
	CONSTRAINT "check_account_holder_name_not_empty" CHECK (length(account_holder_name) > 0),
	CONSTRAINT "check_account_number_not_empty" CHECK (length(account_number) > 0)
);
--> statement-breakpoint
ALTER TABLE "market_bank_accounts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "market_business_info" (
	"representative_name" text NOT NULL,
	"email" text NOT NULL,
	"address" text NOT NULL,
	"detailed_address" text NOT NULL,
	"zip_code" text,
	"tax_code" text NOT NULL,
	"tax_type" text NOT NULL,
	"ecommerce_code" text,
	"business_type" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"business_name" text NOT NULL,
	"phone" text NOT NULL,
	"id" bigint PRIMARY KEY NOT NULL
);
--> statement-breakpoint
ALTER TABLE "market_business_info" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "market_categories" (
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"tag" text NOT NULL,
	"id" bigint PRIMARY KEY NOT NULL,
	CONSTRAINT "market_categories_name_id_key" UNIQUE("tag")
);
--> statement-breakpoint
ALTER TABLE "market_categories" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "market_followers" (
	"customer_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"id" bigint PRIMARY KEY NOT NULL,
	"market_id" bigint NOT NULL
);
--> statement-breakpoint
ALTER TABLE "market_followers" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "market_inquiry_info" (
	"email" text NOT NULL,
	"phone" text NOT NULL,
	"sns_ids" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"id" bigint PRIMARY KEY NOT NULL
);
--> statement-breakpoint
ALTER TABLE "market_inquiry_info" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "market_names" (
	"name" text NOT NULL,
	"language" "language" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"id" bigint PRIMARY KEY NOT NULL,
	"market_id" bigint NOT NULL,
	CONSTRAINT "market_names_country_name_key" UNIQUE("name","language")
);
--> statement-breakpoint
ALTER TABLE "market_names" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "market_publications" (
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"target_country" "country" NOT NULL,
	"is_published" boolean DEFAULT false NOT NULL,
	"id" bigint PRIMARY KEY NOT NULL,
	"market_id" bigint NOT NULL
);
--> statement-breakpoint
ALTER TABLE "market_publications" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "market_sellers" (
	"seller_id" uuid NOT NULL,
	"assigned_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"id" bigint PRIMARY KEY NOT NULL,
	"market_id" bigint NOT NULL
);
--> statement-breakpoint
ALTER TABLE "market_sellers" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "market_settlements" (
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"account_number" text NOT NULL,
	"account_holder" text NOT NULL,
	"bank_id" bigint,
	"currency" "currency" DEFAULT 'VND' NOT NULL,
	"minimum_payout_amount" numeric(15, 2) DEFAULT 10000,
	"payout_schedule" text DEFAULT 'bi_monthly',
	"fx_markup_rate" numeric(5, 2) DEFAULT 0,
	"use_custom_exchange_rate" boolean DEFAULT false,
	"status" text DEFAULT 'active',
	"verification_status" text DEFAULT 'pending',
	"verified_at" timestamp with time zone,
	"verified_by" uuid,
	"notes" text,
	"market_id" bigint NOT NULL,
	CONSTRAINT "check_market_settlements_account_not_empty" CHECK ((length(account_number) > 0) AND (length(account_holder) > 0)),
	CONSTRAINT "check_market_settlements_amounts" CHECK (minimum_payout_amount > (0)::numeric),
	CONSTRAINT "check_market_settlements_fx_rate" CHECK ((fx_markup_rate >= (0)::numeric) AND (fx_markup_rate <= (50)::numeric)),
	CONSTRAINT "market_settlements_payout_schedule_check" CHECK (payout_schedule = ANY (ARRAY['weekly'::text, 'bi_monthly'::text, 'monthly'::text])),
	CONSTRAINT "market_settlements_status_check" CHECK (status = ANY (ARRAY['active'::text, 'suspended'::text, 'pending_verification'::text])),
	CONSTRAINT "market_settlements_verification_status_check" CHECK (verification_status = ANY (ARRAY['pending'::text, 'verified'::text, 'failed'::text]))
);
--> statement-breakpoint
ALTER TABLE "market_settlements" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "market_shipping_info" (
	"company_id" bigint NOT NULL,
	"cost" numeric DEFAULT 0 NOT NULL,
	"return_cost" numeric NOT NULL,
	"suburb_extra_cost" numeric DEFAULT 0,
	"free_above" numeric,
	"currency" "currency" NOT NULL,
	"country" "country" NOT NULL,
	"is_international" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"return_policy" text DEFAULT 'no_return' NOT NULL,
	"shipping_days" text NOT NULL,
	"market_address" bigint,
	"id" bigint PRIMARY KEY NOT NULL,
	"market_id" bigint NOT NULL
);
--> statement-breakpoint
ALTER TABLE "market_shipping_info" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "market_verification_requests" (
	"requested_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"status" text DEFAULT '''writing' NOT NULL,
	"reject_reason" text,
	"reviewed_by" text,
	"settlement_bank" bigint,
	"settlement_bank_account_number" text,
	"settlement_bank_account_holder" text,
	"business_representative_name" text,
	"business_name" text,
	"business_tax_type" text,
	"business_tax_code" text,
	"business_ecommerce_code" text,
	"business_address" jsonb DEFAULT '{}'::jsonb,
	"business_email" text,
	"market_tag" text,
	"market_inquiry_email" text,
	"market_inquiry_phone" text,
	"sns" jsonb,
	"seller_realname" text,
	"seller_email" text,
	"seller_phone" text,
	"shipping_company_id" bigint,
	"shipping_fee" numeric,
	"shipping_return_fee" numeric,
	"files" jsonb DEFAULT '[]'::jsonb,
	"business_type" text,
	"market_name" text,
	"market_styles" text[] NOT NULL,
	"market_target_age" text[],
	"country" "country" NOT NULL,
	"id" bigint PRIMARY KEY NOT NULL,
	"market_id" bigint,
	"type" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "market_verification_requests" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "markets" (
	"tag" text NOT NULL,
	"en_name" text,
	"logo" jsonb NOT NULL,
	"banner" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"country" "country" DEFAULT 'VN' NOT NULL,
	"status" "market_status" DEFAULT 'pending_verification' NOT NULL,
	"address" jsonb,
	"is_active" boolean DEFAULT false NOT NULL,
	"search_vector" text,
	"descriptions" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"id" bigint PRIMARY KEY NOT NULL,
	"categories" bigint[],
	"type" "market_type" NOT NULL,
	CONSTRAINT "markets_tag_key" UNIQUE("tag"),
	CONSTRAINT "markets_en_name_key" UNIQUE("en_name")
);
--> statement-breakpoint
ALTER TABLE "markets" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "markets_exchange_rates" (
	"to_currency" "currency" NOT NULL,
	"rate" numeric NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"from_currency" "currency" NOT NULL,
	"market_id" bigint NOT NULL,
	CONSTRAINT "markets_exchange_rates_rate_check" CHECK (rate > (0)::numeric)
);
--> statement-breakpoint
ALTER TABLE "markets_exchange_rates" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "order_products" (
	"quantity" integer NOT NULL,
	"price" numeric NOT NULL,
	"currency" "currency" DEFAULT 'VND' NOT NULL,
	"option_snapshot" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"product_snapshot" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"coupon" jsonb,
	"discount_amount" integer DEFAULT 0,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"buyer_country" "country" DEFAULT 'VN' NOT NULL,
	"seller_country" "country" DEFAULT 'VN' NOT NULL,
	"is_cross_border" boolean GENERATED ALWAYS AS ((buyer_country <> seller_country)) STORED,
	"settlement_route" text,
	"settlement_status" text DEFAULT 'pending',
	"coupon_discount_amount" numeric DEFAULT 0,
	"applied_coupon_snapshot" jsonb,
	"status" "order_product_status" DEFAULT 'pending' NOT NULL,
	"coupon_id" bigint,
	"market_id" bigint,
	"id" bigint PRIMARY KEY NOT NULL,
	"order_id" bigint NOT NULL,
	"variant_id" bigint NOT NULL,
	"product_id" bigint NOT NULL,
	CONSTRAINT "order_products_discount_amount_check" CHECK (discount_amount >= 0),
	CONSTRAINT "order_products_price_check" CHECK (price >= (0)::numeric),
	CONSTRAINT "order_products_quantity_check" CHECK (quantity > 0),
	CONSTRAINT "order_products_settlement_status_check" CHECK (settlement_status = ANY (ARRAY['pending'::text, 'ready'::text, 'processing'::text, 'completed'::text, 'failed'::text]))
);
--> statement-breakpoint
ALTER TABLE "order_products" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "order_shipping_events" (
	"status" "shipping_status",
	"timestamp" timestamp with time zone DEFAULT now() NOT NULL,
	"description" text,
	"tracking_code" text,
	"created_by" uuid,
	"event_type" text DEFAULT 'INFO' NOT NULL,
	"event_description" text,
	"id" bigint PRIMARY KEY NOT NULL,
	"order_shipping_status_id" bigint NOT NULL,
	CONSTRAINT "order_shipping_events_event_type_check" CHECK (event_type = ANY (ARRAY['INFO'::text, 'STATUS_UPDATE'::text, 'TRACKING_UPDATE'::text]))
);
--> statement-breakpoint
ALTER TABLE "order_shipping_events" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "order_shipping_status" (
	"departure" "country" NOT NULL,
	"arrival" "country" NOT NULL,
	"market_address" jsonb,
	"customer_address" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"departure_shipping_company" bigint,
	"arrival_shipping_company" bigint,
	"weight" bigint,
	"departure_tracking_code" text,
	"arrival_tracking_code" text,
	"departure_checked_at" timestamp with time zone,
	"arrival_checked_at" timestamp with time zone,
	"arrival_processed_by" uuid,
	"departure_processed_by" uuid,
	"status" "shipping_status" DEFAULT 'pending' NOT NULL,
	"is_cross_border" boolean GENERATED ALWAYS AS ((departure <> arrival)) STORED,
	"order_item_id" bigint,
	"id" bigint PRIMARY KEY NOT NULL,
	"order_id" bigint NOT NULL
);
--> statement-breakpoint
ALTER TABLE "order_shipping_status" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "orders" (
	"user_id" uuid NOT NULL,
	"status" "order_status" DEFAULT 'pending',
	"shipping_info" jsonb DEFAULT '{}'::jsonb,
	"total_amount" numeric NOT NULL,
	"refunded_amount" numeric DEFAULT 0 NOT NULL,
	"currency" "currency" DEFAULT 'VND' NOT NULL,
	"order_number" text,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"address_snapshot" jsonb,
	"market_id" bigint NOT NULL,
	"id" bigint PRIMARY KEY NOT NULL,
	"payment_id" bigint,
	CONSTRAINT "unique_order_number" UNIQUE("order_number"),
	CONSTRAINT "check_order_total_positive" CHECK (total_amount > (0)::numeric),
	CONSTRAINT "orders_total_amount_check" CHECK (total_amount > (0)::numeric),
	CONSTRAINT "orders_refunded_amount_check_gte" CHECK (refunded_amount >= 0),
	CONSTRAINT "orders_refunded_amount_check_lte" CHECK (refunded_amount <= total_amount)
);
--> statement-breakpoint
ALTER TABLE "orders" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "payment_drafts" (
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"bulk_snapshot" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"currency" "currency" NOT NULL,
	"country" "country" NOT NULL,
	"customer_id" uuid NOT NULL,
	"product_variants" jsonb NOT NULL,
	"coupon_bulk_snapshot" jsonb,
	"points_to_use" integer DEFAULT 0,
	"address_id" bigint,
	"id" bigint PRIMARY KEY NOT NULL,
	CONSTRAINT "payment_drafts_coupon_bulk_snapshot_check" CHECK (CHECK (jsonb_matches_schema('{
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
        }'::json, coupon_bulk_snapshot)
);
--> statement-breakpoint
ALTER TABLE "payment_drafts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "payment_events" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "payment_events_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"source" text NOT NULL,
	"event_type" text NOT NULL,
	"payload" jsonb,
	"status" "payment_status",
	"occurred_at" timestamp with time zone DEFAULT now(),
	"payment_id" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "payment_tokens" (
	"customer_id" uuid,
	"masked_card_info" text NOT NULL,
	"token" text NOT NULL,
	"id" bigint PRIMARY KEY NOT NULL
);
--> statement-breakpoint
CREATE TABLE "payments" (
	"user_id" uuid NOT NULL,
	"gateway" "payment_gateway" NOT NULL,
	"method" text,
	"method_description" text,
	"amount" numeric(15, 2) NOT NULL,
	"discount_amount" numeric(15, 2) DEFAULT 0,
	"status" "payment_status" DEFAULT 'pending',
	"transaction_id" text,
	"merchant_transaction_id" text,
	"payment_token" text,
	"raw_response" jsonb,
	"is_test" boolean DEFAULT false,
	"country_code" text,
	"device_type" text,
	"utm_source" text,
	"utm_medium" text,
	"utm_campaign" text,
	"paid_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"currency" "currency" NOT NULL,
	"exchange_rate_at_payment" numeric(15, 6),
	"local_currency_amount" numeric(15, 2),
	"platform_fee" numeric(15, 2),
	"pg_fee" numeric(15, 2),
	"platform_fee_rate" numeric(5, 2),
	"pg_fee_rate" numeric(5, 2),
	"exchange_rate_source" text,
	"base_currency" "currency" DEFAULT 'VND',
	"coupon_discount_amount" numeric DEFAULT 0,
	"customer_address_snapshot" jsonb,
	"refunded_amount" numeric(15, 2) DEFAULT 0 NOT NULL,
	"virtual_account_refund_bank_code" text,
	"virtual_account_refund_account_number" text,
	"virtual_account_refund_account_holder" text,
	"payment_draft_id" bigint,
	"points_ledger_id" bigint,
	"id" bigint PRIMARY KEY NOT NULL,
	CONSTRAINT "unique_merchant_transaction_id" UNIQUE("merchant_transaction_id"),
	CONSTRAINT "check_amount_positive" CHECK ((amount > (0)::numeric) AND (amount >= discount_amount)),
	CONSTRAINT "check_exchange_rate_positive" CHECK ((exchange_rate_at_payment IS NULL) OR (exchange_rate_at_payment > (0)::numeric)),
	CONSTRAINT "check_local_currency_logic" CHECK (((exchange_rate_at_payment IS NULL) AND (local_currency_amount IS NULL)) OR ((exchange_rate_at_payment IS NOT NULL) AND (local_currency_amount IS NOT NULL))),
	CONSTRAINT "check_pg_fee_non_negative" CHECK (pg_fee >= (0)::numeric),
	CONSTRAINT "check_pg_fee_rate_valid" CHECK ((pg_fee_rate >= (0)::numeric) AND (pg_fee_rate <= (100)::numeric)),
	CONSTRAINT "check_platform_fee_non_negative" CHECK (platform_fee >= (0)::numeric),
	CONSTRAINT "check_platform_fee_rate_valid" CHECK ((platform_fee_rate >= (0)::numeric) AND (platform_fee_rate <= (100)::numeric)),
	CONSTRAINT "payments_amount_check" CHECK (amount > (0)::numeric),
	CONSTRAINT "payments_discount_amount_check" CHECK (discount_amount >= (0)::numeric),
	CONSTRAINT "check_refunded_amount_logic" CHECK ((refunded_amount >= (0)::numeric) AND (refunded_amount <= amount))
);
--> statement-breakpoint
CREATE TABLE "payout_items" (
	"item_gross_amount" numeric(15, 2) NOT NULL,
	"item_platform_fee" numeric(15, 2) DEFAULT 0 NOT NULL,
	"item_pg_fee" numeric(15, 2) DEFAULT 0 NOT NULL,
	"item_net_amount" numeric(15, 2) NOT NULL,
	"original_currency" "currency" NOT NULL,
	"settlement_currency" "currency" NOT NULL,
	"exchange_rate" numeric(15, 6),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"order_product_id" bigint NOT NULL,
	"id" bigint PRIMARY KEY NOT NULL,
	"payout_id" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "payouts" (
	"period_start" date NOT NULL,
	"period_end" date NOT NULL,
	"period_label" text NOT NULL,
	"gross_amount" numeric(15, 2) DEFAULT 0 NOT NULL,
	"platform_fee" numeric(15, 2) DEFAULT 0 NOT NULL,
	"pg_fee" numeric(15, 2) DEFAULT 0 NOT NULL,
	"exchange_fee" numeric(15, 2) DEFAULT 0 NOT NULL,
	"net_amount" numeric(15, 2) DEFAULT 0 NOT NULL,
	"settlement_currency" "currency" NOT NULL,
	"exchange_rate" numeric(15, 6),
	"remittance_fx" numeric(15, 6),
	"settlement_route" text NOT NULL,
	"pg_gateway" "payment_gateway",
	"is_cross_border" boolean DEFAULT false NOT NULL,
	"status" text DEFAULT 'draft',
	"payout_method" text DEFAULT 'bank_transfer',
	"transaction_reference" text,
	"notes" text,
	"approved_by" uuid,
	"approved_at" timestamp with time zone,
	"processed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"bank_name_snapshot" text,
	"bank_code_snapshot" text,
	"account_number_snapshot" text,
	"account_holder_snapshot" text,
	"destination_bank_account_id" bigint,
	"origin_bank_account_id" bigint,
	"market_id" bigint,
	"id" bigint PRIMARY KEY NOT NULL,
	CONSTRAINT "check_amounts_non_negative" CHECK ((gross_amount >= (0)::numeric) AND (platform_fee >= (0)::numeric) AND (pg_fee >= (0)::numeric) AND (exchange_fee >= (0)::numeric)),
	CONSTRAINT "check_net_amount_calculation" CHECK (net_amount = (((gross_amount - platform_fee) - pg_fee) - exchange_fee)),
	CONSTRAINT "check_period_valid" CHECK (period_end >= period_start),
	CONSTRAINT "payouts_payout_method_check" CHECK (payout_method = ANY (ARRAY['bank_transfer'::text, 'wire_transfer'::text, 'digital_wallet'::text])),
	CONSTRAINT "payouts_status_check" CHECK (status = ANY (ARRAY['draft'::text, 'pending_approval'::text, 'approved'::text, 'processing'::text, 'completed'::text, 'failed'::text, 'cancelled'::text]))
);
--> statement-breakpoint
CREATE TABLE "products_exchange_rates" (
	"to_currency" "currency" NOT NULL,
	"rate" numeric NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"product_id" bigint NOT NULL,
	CONSTRAINT "products_exchange_rates_rate_check" CHECK (rate > (0)::numeric)
);
--> statement-breakpoint
ALTER TABLE "products_exchange_rates" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "profiles" (
	"id" uuid PRIMARY KEY NOT NULL,
	"role" "app_role" DEFAULT 'customer' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"country" "country" DEFAULT 'VN' NOT NULL,
	"email" text NOT NULL,
	"expo_push_token" text,
	"language" "language" DEFAULT 'vi' NOT NULL,
	"currency" "currency" DEFAULT 'VND' NOT NULL
);
--> statement-breakpoint
ALTER TABLE "profiles" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "auth"."refresh_tokens" (
	"instance_id" uuid,
	"id" bigserial NOT NULL,
	"token" varchar(255),
	"user_id" varchar(255),
	"revoked" boolean,
	"created_at" timestamp with time zone,
	"updated_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "refund_requests" (
	"order_id" bigint NOT NULL,
	"payment_id" bigint NOT NULL,
	"user_id" uuid NOT NULL,
	"type" "refund_request_type" NOT NULL,
	"status" "refund_request_status" DEFAULT 'requested' NOT NULL,
	"requested_amount" numeric(15, 2),
	"reason_code" text,
	"reason_detail" text,
	"reason_image" jsonb NOT NULL,
	"approved_by" uuid,
	"approved_at" timestamp with time zone,
	"rejected_by" uuid,
	"rejected_at" timestamp with time zone,
	"rejection_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"id" bigint PRIMARY KEY NOT NULL
);
--> statement-breakpoint
CREATE TABLE "refunds" (
	"refund_request_id" bigint,
	"payment_id" bigint NOT NULL,
	"amount" numeric(15, 2) NOT NULL,
	"currency" "currency" NOT NULL,
	"status" "refund_status" DEFAULT 'pending' NOT NULL,
	"provider" text DEFAULT 'megapay' NOT NULL,
	"pg_refund_id" text,
	"pg_result_cd" text,
	"pg_result_msg" text,
	"raw_response" jsonb,
	"requested_at" timestamp with time zone DEFAULT now() NOT NULL,
	"processed_at" timestamp with time zone,
	"failed_at" timestamp with time zone,
	"failure_reason" text,
	"merchant_fee" numeric(15, 2),
	"remain_amount" numeric(15, 2),
	"inquiry_raw_response" jsonb,
	"id" bigint PRIMARY KEY NOT NULL,
	CONSTRAINT "refunds_amount_check" CHECK (amount > (0)::numeric)
);
--> statement-breakpoint
CREATE TABLE "review_helpful_vote" (
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"voted_by" uuid NOT NULL,
	"helpful" boolean DEFAULT true NOT NULL,
	"id" bigint PRIMARY KEY NOT NULL,
	"review_id" bigint NOT NULL
);
--> statement-breakpoint
ALTER TABLE "review_helpful_vote" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "review_reports" (
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"reported_by" uuid NOT NULL,
	"reason" "review_report_reason" NOT NULL,
	"description" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"handled_by" uuid,
	"handled_at" timestamp with time zone,
	"id" bigint PRIMARY KEY NOT NULL,
	"review_id" bigint NOT NULL
);
--> statement-breakpoint
ALTER TABLE "review_reports" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "reviews" (
	"customer_id" uuid,
	"rating" numeric DEFAULT 5 NOT NULL,
	"content" text NOT NULL,
	"images" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"seller_comment" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"meta" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"order_id" uuid,
	"is_hidden" boolean DEFAULT false NOT NULL,
	"product_id" bigint,
	"id" bigint PRIMARY KEY NOT NULL
);
--> statement-breakpoint
ALTER TABLE "reviews" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "auth"."schema_migrations" (
	"version" varchar(255) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sellers" (
	"id" uuid PRIMARY KEY NOT NULL,
	"country" "country" DEFAULT 'VN' NOT NULL,
	"real_name" text NOT NULL,
	"phone_number" text,
	"status" text DEFAULT 'active',
	"verification_status" text DEFAULT 'pending',
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"email" text NOT NULL,
	CONSTRAINT "sellers_status_check" CHECK (status = ANY (ARRAY['active'::text, 'suspended'::text, 'pending_verification'::text])),
	CONSTRAINT "sellers_verification_status_check" CHECK (verification_status = ANY (ARRAY['pending'::text, 'verified'::text, 'rejected'::text]))
);
--> statement-breakpoint
ALTER TABLE "sellers" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "settlement_banks" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "settlement_banks_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"display_name" text NOT NULL,
	"english_name" text,
	"bank_code" text,
	"swift_code" text,
	"country" "country" NOT NULL,
	"supports_domestic" boolean DEFAULT true,
	"supports_international" boolean DEFAULT false,
	"min_settlement_amount" numeric(15, 2) DEFAULT 0,
	"max_settlement_amount" numeric(15, 2),
	"domestic_fee" numeric(15, 2) DEFAULT 0,
	"international_fee" numeric(15, 2) DEFAULT 0,
	"is_active" boolean DEFAULT true NOT NULL,
	"description" text,
	"notes" text,
	CONSTRAINT "check_settlement_banks_amounts" CHECK ((min_settlement_amount >= (0)::numeric) AND ((max_settlement_amount IS NULL) OR (max_settlement_amount >= min_settlement_amount)))
);
--> statement-breakpoint
ALTER TABLE "settlement_banks" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "shipping_companies" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "shipping_companies_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"en_name" text NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"country" "country" DEFAULT 'VN' NOT NULL
);
--> statement-breakpoint
ALTER TABLE "shipping_companies" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "auth"."users" (
	"instance_id" uuid,
	"id" uuid NOT NULL,
	"aud" varchar(255),
	"role" varchar(255),
	"email" varchar(255),
	"encrypted_password" varchar(255),
	"confirmed_at" timestamp with time zone,
	"invited_at" timestamp with time zone,
	"confirmation_token" varchar(255),
	"confirmation_sent_at" timestamp with time zone,
	"recovery_token" varchar(255),
	"recovery_sent_at" timestamp with time zone,
	"email_change_token_new" varchar(255),
	"email_change_token_current" varchar(255),
	"email_change" varchar(255),
	"email_change_sent_at" timestamp with time zone,
	"last_sign_in_at" timestamp with time zone,
	"raw_app_meta_data" jsonb,
	"raw_user_meta_data" jsonb,
	"is_super_admin" boolean,
	"created_at" timestamp with time zone,
	"updated_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "vn_address_mapping" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"province_name" text,
	"district_name" text,
	"ward_name" text,
	"ghn_province_id" integer,
	"ghn_district_id" integer,
	"ghn_ward_code" text,
	"openapi_province_code" text,
	"openapi_district_code" text,
	"openapi_ward_code" text,
	"vtp_province_id" text,
	"vtp_district_id" text,
	"vtp_ward_id" text,
	"match_type" text,
	"search_text" text
);
--> statement-breakpoint
ALTER TABLE "vn_address_mapping" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "wishlist" (
	"customer_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"product_id" bigint NOT NULL,
	"id" bigint PRIMARY KEY NOT NULL
);
--> statement-breakpoint
ALTER TABLE "wishlist" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "product_analytics" (
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"session_id" uuid,
	"device_id" text,
	"gender" text,
	"age" text,
	"event" text,
	"from_where" text,
	"query" text,
	"country" "country",
	"id" bigint PRIMARY KEY NOT NULL,
	"variant_id" bigint,
	"product_id" bigint
);
--> statement-breakpoint
CREATE TABLE "product_categories" (
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"category_id" bigint NOT NULL,
	"id" bigint PRIMARY KEY NOT NULL,
	"product_id" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "product_descriptions" (
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"language" "language" DEFAULT 'vi' NOT NULL,
	"description_data" jsonb NOT NULL,
	"meta" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"matter" text NOT NULL,
	"manufacturing_company" text NOT NULL,
	"manufacturing_country" text NOT NULL,
	"warranty_options" text NOT NULL,
	"id" bigint PRIMARY KEY NOT NULL,
	"product_id" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "product_measurements" (
	"tag" text NOT NULL,
	"value" numeric NOT NULL,
	"unit" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"position" bigint NOT NULL,
	"id" bigint PRIMARY KEY NOT NULL,
	"option_id" bigint NOT NULL,
	"product_id" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "product_option_values" (
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"value" text NOT NULL,
	"position" bigint DEFAULT 0 NOT NULL,
	"meta" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"id" bigint PRIMARY KEY NOT NULL,
	"option_id" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "product_options" (
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"type" text DEFAULT 'size' NOT NULL,
	"name" text DEFAULT 'M' NOT NULL,
	"position" bigint DEFAULT 0 NOT NULL,
	"id" bigint PRIMARY KEY NOT NULL,
	"product_id" bigint
);
--> statement-breakpoint
CREATE TABLE "product_publications" (
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"country" "country" NOT NULL,
	"is_published" boolean DEFAULT false NOT NULL,
	"id" bigint PRIMARY KEY NOT NULL,
	"product_id" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "product_shipping_info" (
	"company_id" bigint NOT NULL,
	"cost" numeric NOT NULL,
	"return_cost" numeric NOT NULL,
	"suburb_extra_cost" numeric DEFAULT 0 NOT NULL,
	"free_above" numeric NOT NULL,
	"currency" "currency" DEFAULT 'VND' NOT NULL,
	"is_international" boolean DEFAULT false NOT NULL,
	"country" "country" DEFAULT 'VN' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"return_policy" text DEFAULT 'no_return' NOT NULL,
	"shipping_days" text NOT NULL,
	"market_address" bigint NOT NULL,
	"id" bigint PRIMARY KEY NOT NULL,
	"product_id" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "product_temp" (
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"data" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"market_id" bigint NOT NULL,
	"id" bigint PRIMARY KEY NOT NULL
);
--> statement-breakpoint
CREATE TABLE "product_variant_options" (
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"value_id" bigint NOT NULL,
	"id" bigint PRIMARY KEY NOT NULL,
	"variant_id" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "product_variants" (
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"sku" text,
	"price_modifier" numeric DEFAULT 0 NOT NULL,
	"stock" bigint DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT false NOT NULL,
	"is_published" boolean DEFAULT false NOT NULL,
	"meta" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"id" bigint PRIMARY KEY NOT NULL,
	"product_id" bigint NOT NULL,
	CONSTRAINT "product_variants_stock_non_negative" CHECK (stock >= 0)
);
--> statement-breakpoint
CREATE TABLE "product_vectors" (
	"id" bigint PRIMARY KEY NOT NULL,
	"product_id" bigint NOT NULL,
	"embeddings" vector(1536) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "products" (
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"display_name" text NOT NULL,
	"thumbnail_image" jsonb NOT NULL,
	"images" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"is_active" boolean DEFAULT false NOT NULL,
	"is_published" boolean DEFAULT false NOT NULL,
	"meta" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"discount" numeric DEFAULT 0 NOT NULL,
	"country" "country" DEFAULT 'VN' NOT NULL,
	"discount_is_percentage" boolean DEFAULT true NOT NULL,
	"display_price" numeric DEFAULT 10000 NOT NULL,
	"currency" "currency" DEFAULT 'VND' NOT NULL,
	"display_name_translations" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"search_vector" text DEFAULT '' NOT NULL,
	"product_code" text,
	"is_deleted" boolean DEFAULT false NOT NULL,
	"market_id" bigint NOT NULL,
	"id" bigint PRIMARY KEY NOT NULL,
	CONSTRAINT "products_discount_check" CHECK (discount >= 0),
	CONSTRAINT "products_discount_range" CHECK ((NOT discount_is_percentage) OR (discount_is_percentage AND (discount >= 0) AND (discount < 100))),
	CONSTRAINT "products_display_price_check" CHECK (display_price > (0)::numeric),
	CONSTRAINT "products_display_price_positive" CHECK (display_price >= (0)::numeric)
);
--> statement-breakpoint
ALTER TABLE "user_points_ledger" ADD CONSTRAINT "user_points_ledger_user_id_customers_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."customers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_points_reservations" ADD CONSTRAINT "user_points_reservations_user_id_customers_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."customers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_points_wallet" ADD CONSTRAINT "user_points_wallet_user_id_customers_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."customers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "admin_role_permissions" ADD CONSTRAINT "admin_role_permissions_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "public"."admin_roles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "admin_role_permissions" ADD CONSTRAINT "admin_role_permissions_permission_id_fkey" FOREIGN KEY ("permission_id") REFERENCES "public"."admin_permissions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "admin_users" ADD CONSTRAINT "admin_users_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "public"."admin_roles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ad_budget_usage" ADD CONSTRAINT "ad_budget_usage_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "public"."ad_campaigns"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ad_campaign_products" ADD CONSTRAINT "ad_campaign_products_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "public"."ad_campaigns"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ad_campaigns" ADD CONSTRAINT "ad_campaigns_market_id_fkey" FOREIGN KEY ("market_id") REFERENCES "public"."markets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ad_conversions" ADD CONSTRAINT "ad_conversions_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "public"."ad_campaigns"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ad_credit_transactions" ADD CONSTRAINT "ad_credit_transactions_market_id_fkey" FOREIGN KEY ("market_id") REFERENCES "public"."markets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ad_credits" ADD CONSTRAINT "ad_credits_market_id_fkey" FOREIGN KEY ("market_id") REFERENCES "public"."markets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ad_daily_stats" ADD CONSTRAINT "ad_daily_stats_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "public"."ad_campaigns"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ad_events" ADD CONSTRAINT "ad_events_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "public"."ad_campaigns"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ad_payments" ADD CONSTRAINT "ad_payments_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "public"."ad_credit_transactions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ad_credit_payments" ADD CONSTRAINT "ad_credit_payments_market_id_fkey" FOREIGN KEY ("market_id") REFERENCES "public"."markets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cart_items" ADD CONSTRAINT "cart_items_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "cart_items" ADD CONSTRAINT "cart_items_product_variant_id_fkey" FOREIGN KEY ("product_variant_id") REFERENCES "public"."product_variants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "categories" ADD CONSTRAINT "categories_parent_fkey" FOREIGN KEY ("parent") REFERENCES "public"."categories"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coupon_analytics" ADD CONSTRAINT "coupon_analytics_coupon_id_fkey" FOREIGN KEY ("coupon_id") REFERENCES "public"."coupons"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coupon_analytics" ADD CONSTRAINT "coupon_analytics_market_id_fkey" FOREIGN KEY ("market_id") REFERENCES "public"."markets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coupon_analytics" ADD CONSTRAINT "coupon_analytics_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coupon_download_codes" ADD CONSTRAINT "coupon_download_codes_used_by_fkey" FOREIGN KEY ("used_by") REFERENCES "public"."customers"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "coupon_download_codes" ADD CONSTRAINT "coupon_download_codes_coupon_id_fkey" FOREIGN KEY ("coupon_id") REFERENCES "public"."coupons"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coupons" ADD CONSTRAINT "coupons_issued_by_market_id_fkey" FOREIGN KEY ("issued_by_market_id") REFERENCES "public"."markets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coupons" ADD CONSTRAINT "coupons_target_market_id_fkey" FOREIGN KEY ("target_market_id") REFERENCES "public"."markets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coupons_downloads" ADD CONSTRAINT "coupons_downloads_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coupons_downloads" ADD CONSTRAINT "coupons_downloads_dl_code_id_fkey" FOREIGN KEY ("dl_code_id") REFERENCES "public"."coupon_download_codes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coupons_downloads" ADD CONSTRAINT "coupons_downloads_coupon_id_fkey" FOREIGN KEY ("coupon_id") REFERENCES "public"."coupons"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customer_address" ADD CONSTRAINT "customer_address_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "customer_address" ADD CONSTRAINT "customer_address_vn_internal_mapping_id_fkey" FOREIGN KEY ("vn_internal_mapping_id") REFERENCES "public"."vn_address_mapping"("id") ON DELETE no action ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "customer_service_codes" ADD CONSTRAINT "customer_service_codes_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "customers" ADD CONSTRAINT "customers_id_fkey" FOREIGN KEY ("id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "inquiry" ADD CONSTRAINT "inquiry_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "inquiry" ADD CONSTRAINT "inquiry_market_id_fkey" FOREIGN KEY ("market_id") REFERENCES "public"."markets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inquiry_message_reads" ADD CONSTRAINT "inquiry_message_reads_message_id_fkey" FOREIGN KEY ("message_id") REFERENCES "public"."inquiry_messages"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "inquiry_messages" ADD CONSTRAINT "inquiry_messages_inquiry_id_fkey" FOREIGN KEY ("inquiry_id") REFERENCES "public"."inquiry"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "market_ad_credit_logs" ADD CONSTRAINT "market_ad_credit_logs_market_id_fkey" FOREIGN KEY ("market_id") REFERENCES "public"."markets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "market_ad_credits" ADD CONSTRAINT "market_ad_credits_market_id_fkey" FOREIGN KEY ("market_id") REFERENCES "public"."markets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "market_address" ADD CONSTRAINT "market_address_vn_internal_mapping_id_fkey" FOREIGN KEY ("vn_internal_mapping_id") REFERENCES "public"."vn_address_mapping"("id") ON DELETE no action ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "market_address" ADD CONSTRAINT "market_address_market_id_fkey" FOREIGN KEY ("market_id") REFERENCES "public"."markets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "market_bank_accounts" ADD CONSTRAINT "bank_accounts_market_id_fkey" FOREIGN KEY ("market_id") REFERENCES "public"."markets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "market_business_info" ADD CONSTRAINT "market_business_info_id_fkey" FOREIGN KEY ("id") REFERENCES "public"."markets"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "market_followers" ADD CONSTRAINT "market_followers_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "market_followers" ADD CONSTRAINT "market_followers_market_id_fkey" FOREIGN KEY ("market_id") REFERENCES "public"."markets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "market_inquiry_info" ADD CONSTRAINT "market_inquiry_info_id_fkey" FOREIGN KEY ("id") REFERENCES "public"."markets"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "market_names" ADD CONSTRAINT "market_names_market_id_fkey" FOREIGN KEY ("market_id") REFERENCES "public"."markets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "market_publications" ADD CONSTRAINT "market_publications_market_id_fkey" FOREIGN KEY ("market_id") REFERENCES "public"."markets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "market_sellers" ADD CONSTRAINT "market_sellers_assigned_by_fkey" FOREIGN KEY ("assigned_by") REFERENCES "public"."profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "market_sellers" ADD CONSTRAINT "market_sellers_seller_id_fkey" FOREIGN KEY ("seller_id") REFERENCES "public"."sellers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "market_sellers" ADD CONSTRAINT "market_sellers_market_id_fkey" FOREIGN KEY ("market_id") REFERENCES "public"."markets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "market_settlements" ADD CONSTRAINT "market_settlements_bank_id_fkey" FOREIGN KEY ("bank_id") REFERENCES "public"."settlement_banks"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "market_settlements" ADD CONSTRAINT "market_settlements_verified_by_fkey" FOREIGN KEY ("verified_by") REFERENCES "auth"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "market_settlements" ADD CONSTRAINT "market_settlements_market_id_fkey" FOREIGN KEY ("market_id") REFERENCES "public"."markets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "market_shipping_info" ADD CONSTRAINT "market_shipping_info_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "public"."shipping_companies"("id") ON DELETE no action ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "market_shipping_info" ADD CONSTRAINT "market_shipping_info_market_address_fkey" FOREIGN KEY ("market_address") REFERENCES "public"."market_address"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "market_shipping_info" ADD CONSTRAINT "market_shipping_info_market_id_fkey" FOREIGN KEY ("market_id") REFERENCES "public"."markets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "market_verification_requests" ADD CONSTRAINT "market_verification_request_requested_by_fkey" FOREIGN KEY ("requested_by") REFERENCES "public"."sellers"("id") ON DELETE no action ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "market_verification_requests" ADD CONSTRAINT "market_verification_request_settlement_bank_fkey" FOREIGN KEY ("settlement_bank") REFERENCES "public"."settlement_banks"("id") ON DELETE no action ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "market_verification_requests" ADD CONSTRAINT "market_verification_requests_shipping_company_id_fkey" FOREIGN KEY ("shipping_company_id") REFERENCES "public"."shipping_companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "market_verification_requests" ADD CONSTRAINT "market_verification_request_market_id_fkey" FOREIGN KEY ("market_id") REFERENCES "public"."markets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "markets_exchange_rates" ADD CONSTRAINT "markets_exchange_rates_market_id_fkey" FOREIGN KEY ("market_id") REFERENCES "public"."markets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_products" ADD CONSTRAINT "order_products_coupon_id_fkey" FOREIGN KEY ("coupon_id") REFERENCES "public"."coupons"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_products" ADD CONSTRAINT "order_products_market_id_fkey" FOREIGN KEY ("market_id") REFERENCES "public"."markets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_products" ADD CONSTRAINT "order_products_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_products" ADD CONSTRAINT "order_products_variant_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "public"."product_variants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_products" ADD CONSTRAINT "order_products_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_shipping_events" ADD CONSTRAINT "order_shipping_events_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_shipping_events" ADD CONSTRAINT "order_shipping_events_order_shipping_status_id_fkey" FOREIGN KEY ("order_shipping_status_id") REFERENCES "public"."order_shipping_status"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_shipping_status" ADD CONSTRAINT "order_shipping_status_arrival_processed_by_fkey" FOREIGN KEY ("arrival_processed_by") REFERENCES "public"."profiles"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "order_shipping_status" ADD CONSTRAINT "order_shipping_status_arrival_shipping_company_fkey" FOREIGN KEY ("arrival_shipping_company") REFERENCES "public"."shipping_companies"("id") ON DELETE no action ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "order_shipping_status" ADD CONSTRAINT "order_shipping_status_departure_processed_by_fkey" FOREIGN KEY ("departure_processed_by") REFERENCES "public"."profiles"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "order_shipping_status" ADD CONSTRAINT "order_shipping_status_departure_shipping_company_fkey" FOREIGN KEY ("departure_shipping_company") REFERENCES "public"."shipping_companies"("id") ON DELETE no action ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "order_shipping_status" ADD CONSTRAINT "order_shipping_status_order_item_id_fkey" FOREIGN KEY ("order_item_id") REFERENCES "public"."order_products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_shipping_status" ADD CONSTRAINT "order_shipping_status_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_market_id_fkey" FOREIGN KEY ("market_id") REFERENCES "public"."markets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "public"."payments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_drafts" ADD CONSTRAINT "payment_drafts_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "payment_drafts" ADD CONSTRAINT "payment_drafts_address_id_fkey" FOREIGN KEY ("address_id") REFERENCES "public"."customer_address"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_events" ADD CONSTRAINT "payment_events_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "public"."payments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_tokens" ADD CONSTRAINT "payment_tokens_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_payment_draft_id_fkey" FOREIGN KEY ("payment_draft_id") REFERENCES "public"."payment_drafts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_points_ledger_id_fkey" FOREIGN KEY ("points_ledger_id") REFERENCES "public"."user_points_ledger"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payout_items" ADD CONSTRAINT "payout_items_order_product_id_fkey" FOREIGN KEY ("order_product_id") REFERENCES "public"."order_products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payout_items" ADD CONSTRAINT "payout_items_payout_id_fkey" FOREIGN KEY ("payout_id") REFERENCES "public"."payouts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payouts" ADD CONSTRAINT "payouts_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "auth"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payouts" ADD CONSTRAINT "payouts_destination_bank_account_id_fkey" FOREIGN KEY ("destination_bank_account_id") REFERENCES "public"."market_bank_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payouts" ADD CONSTRAINT "payouts_origin_bank_account_id_fkey" FOREIGN KEY ("origin_bank_account_id") REFERENCES "public"."market_bank_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payouts" ADD CONSTRAINT "payouts_market_id_fkey" FOREIGN KEY ("market_id") REFERENCES "public"."markets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "products_exchange_rates" ADD CONSTRAINT "products_exchange_rates_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_id_fkey" FOREIGN KEY ("id") REFERENCES "auth"."users"("id") ON DELETE no action ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "refund_requests" ADD CONSTRAINT "refund_requests_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "refund_requests" ADD CONSTRAINT "refund_requests_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "public"."payments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "refund_requests" ADD CONSTRAINT "refund_requests_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "refund_requests" ADD CONSTRAINT "refund_requests_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "auth"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "refund_requests" ADD CONSTRAINT "refund_requests_rejected_by_fkey" FOREIGN KEY ("rejected_by") REFERENCES "auth"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "refunds" ADD CONSTRAINT "refunds_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "public"."payments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "refunds" ADD CONSTRAINT "refunds_refund_request_id_fkey" FOREIGN KEY ("refund_request_id") REFERENCES "public"."refund_requests"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_helpful_vote" ADD CONSTRAINT "review_helpful_vote_voted_by_fkey" FOREIGN KEY ("voted_by") REFERENCES "public"."customers"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "review_helpful_vote" ADD CONSTRAINT "review_helpful_vote_review_id_fkey" FOREIGN KEY ("review_id") REFERENCES "public"."reviews"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_reports" ADD CONSTRAINT "review_reports_handled_by_fkey" FOREIGN KEY ("handled_by") REFERENCES "auth"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_reports" ADD CONSTRAINT "review_reports_reported_by_fkey" FOREIGN KEY ("reported_by") REFERENCES "public"."customers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_reports" ADD CONSTRAINT "review_reports_review_id_fkey" FOREIGN KEY ("review_id") REFERENCES "public"."reviews"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sellers" ADD CONSTRAINT "sellers_id_fkey" FOREIGN KEY ("id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "wishlist" ADD CONSTRAINT "wishlist_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "wishlist" ADD CONSTRAINT "wishlist_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_analytics" ADD CONSTRAINT "product_analytics_variant_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "public"."product_variants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_analytics" ADD CONSTRAINT "product_analytics_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_categories" ADD CONSTRAINT "product_categories_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_categories" ADD CONSTRAINT "product_categories_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_descriptions" ADD CONSTRAINT "product_descriptions_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_measurements" ADD CONSTRAINT "product_measurements_option_id_fkey" FOREIGN KEY ("option_id") REFERENCES "public"."product_option_values"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_measurements" ADD CONSTRAINT "product_measurements_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_option_values" ADD CONSTRAINT "product_option_values_option_id_fkey" FOREIGN KEY ("option_id") REFERENCES "public"."product_options"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_options" ADD CONSTRAINT "product_options_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_publications" ADD CONSTRAINT "product_publications_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_shipping_info" ADD CONSTRAINT "product_shipping_info_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "public"."shipping_companies"("id") ON DELETE no action ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "product_shipping_info" ADD CONSTRAINT "product_shipping_info_market_address_fkey" FOREIGN KEY ("market_address") REFERENCES "public"."market_address"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_shipping_info" ADD CONSTRAINT "product_shipping_info_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_temp" ADD CONSTRAINT "product_temp_market_id_fkey" FOREIGN KEY ("market_id") REFERENCES "public"."markets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_variant_options" ADD CONSTRAINT "product_variant_options_value_id_fkey" FOREIGN KEY ("value_id") REFERENCES "public"."product_option_values"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_variant_options" ADD CONSTRAINT "product_variant_options_variant_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "public"."product_variants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_variants" ADD CONSTRAINT "product_variants_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_vectors" ADD CONSTRAINT "product_vectors_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_market_id_fkey" FOREIGN KEY ("market_id") REFERENCES "public"."markets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_admin_permissions_resource" ON "admin_permissions" USING btree ("resource");--> statement-breakpoint
CREATE INDEX "idx_admin_role_permissions_role_id" ON "admin_role_permissions" USING btree ("role_id");--> statement-breakpoint
CREATE INDEX "idx_admin_roles_name" ON "admin_roles" USING btree ("name");--> statement-breakpoint
CREATE INDEX "idx_admin_users_email" ON "admin_users" USING btree ("email");--> statement-breakpoint
CREATE INDEX "idx_admin_users_role_id" ON "admin_users" USING btree ("role_id");--> statement-breakpoint
CREATE INDEX "ad_campaign_products_campaign_id_idx" ON "ad_campaign_products" USING btree ("campaign_id");--> statement-breakpoint
CREATE INDEX "ad_campaign_products_product_id_idx" ON "ad_campaign_products" USING btree ("product_id");--> statement-breakpoint
CREATE INDEX "ad_campaigns_market_id_idx" ON "ad_campaigns" USING btree ("market_id");--> statement-breakpoint
CREATE INDEX "ad_campaigns_status_idx" ON "ad_campaigns" USING btree ("status");--> statement-breakpoint
CREATE INDEX "ad_campaigns_target_country_idx" ON "ad_campaigns" USING btree ("target_country");--> statement-breakpoint
CREATE INDEX "ad_conversions_campaign_converted_idx" ON "ad_conversions" USING btree ("campaign_id","converted_at");--> statement-breakpoint
CREATE INDEX "ad_credit_transactions_market_id_idx" ON "ad_credit_transactions" USING btree ("market_id");--> statement-breakpoint
CREATE INDEX "ad_credit_transactions_type_idx" ON "ad_credit_transactions" USING btree ("type");--> statement-breakpoint
CREATE INDEX "ad_credit_transactions_created_at_idx" ON "ad_credit_transactions" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "ad_daily_stats_date_idx" ON "ad_daily_stats" USING btree ("date");--> statement-breakpoint
CREATE INDEX "ad_daily_stats_campaign_id_idx" ON "ad_daily_stats" USING btree ("campaign_id");--> statement-breakpoint
CREATE INDEX "ad_events_campaign_created_idx" ON "ad_events" USING btree ("campaign_id","created_at");--> statement-breakpoint
CREATE INDEX "ad_events_product_created_idx" ON "ad_events" USING btree ("product_id","created_at");--> statement-breakpoint
CREATE INDEX "ad_payments_market_status_idx" ON "ad_payments" USING btree ("market_id","payment_status");--> statement-breakpoint
CREATE INDEX "audit_logs_instance_id_idx" ON "auth"."audit_log_entries" USING btree ("instance_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "bundles_channel_idx" ON "bundles" USING btree ("channel" text_ops);--> statement-breakpoint
CREATE INDEX "bundles_fingerprint_hash_idx" ON "bundles" USING btree ("fingerprint_hash" text_ops);--> statement-breakpoint
CREATE INDEX "bundles_target_app_version_idx" ON "bundles" USING btree ("target_app_version" text_ops);--> statement-breakpoint
CREATE INDEX "cart_items_customer_id_idx" ON "cart_items" USING btree ("customer_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "categories_sort_order_idx" ON "categories" USING btree ("sort_order" int4_ops);--> statement-breakpoint
CREATE INDEX "coupon_analytics_device_id_idx" ON "coupon_analytics" USING btree ("device_id" text_ops);--> statement-breakpoint
CREATE INDEX "idx_coupon_analytics_event" ON "coupon_analytics" USING btree ("event" text_ops,"timestamp" text_ops);--> statement-breakpoint
CREATE INDEX "idx_coupons_active_dates" ON "coupons" USING btree ("is_active" timestamptz_ops,"start_date" timestamptz_ops,"end_date" timestamptz_ops) WHERE (is_active = true);--> statement-breakpoint
CREATE INDEX "idx_coupons_code" ON "coupons" USING btree ("code" text_ops);--> statement-breakpoint
CREATE INDEX "idx_coupons_downloads_customer" ON "coupons_downloads" USING btree ("customer_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "customer_address_customer_id_idx" ON "customer_address" USING btree ("customer_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "customer_address_vn_internal_mapping_id_idx" ON "customer_address" USING btree ("vn_internal_mapping_id" int8_ops);--> statement-breakpoint
CREATE INDEX "idx_inquiry_message_reads_message" ON "inquiry_message_reads" USING btree ("message_id");--> statement-breakpoint
CREATE INDEX "idx_inquiry_message_reads_reader" ON "inquiry_message_reads" USING btree ("reader_id");--> statement-breakpoint
CREATE INDEX "market_address_vn_internal_mapping_id_idx" ON "market_address" USING btree ("vn_internal_mapping_id" int8_ops);--> statement-breakpoint
CREATE INDEX "idx_bank_accounts_country_currency" ON "market_bank_accounts" USING btree ("country" enum_ops,"currency" enum_ops);--> statement-breakpoint
CREATE INDEX "idx_market_followers_created_at" ON "market_followers" USING btree ("created_at" timestamptz_ops);--> statement-breakpoint
CREATE INDEX "idx_market_followers_customer_id" ON "market_followers" USING btree ("customer_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_market_names_market_id" ON "market_names" USING btree ("market_id" int8_ops);--> statement-breakpoint
CREATE INDEX "idx_market_publications_market_id" ON "market_publications" USING btree ("market_id" int8_ops);--> statement-breakpoint
CREATE INDEX "idx_market_sellers_assigned" ON "market_sellers" USING btree ("assigned_by" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_market_sellers_seller" ON "market_sellers" USING btree ("seller_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_market_settlements_bank_id" ON "market_settlements" USING btree ("bank_id" int8_ops);--> statement-breakpoint
CREATE INDEX "idx_market_settlements_status" ON "market_settlements" USING btree ("status" text_ops);--> statement-breakpoint
CREATE INDEX "idx_market_settlements_verification" ON "market_settlements" USING btree ("verification_status" text_ops);--> statement-breakpoint
CREATE INDEX "market_settlements_verified_by_idx" ON "market_settlements" USING btree ("verified_by" uuid_ops);--> statement-breakpoint
CREATE INDEX "market_verification_requests_requested_by_idx" ON "market_verification_requests" USING btree ("requested_by" uuid_ops);--> statement-breakpoint
CREATE INDEX "market_verification_requests_settlement_bank_idx" ON "market_verification_requests" USING btree ("settlement_bank" int8_ops);--> statement-breakpoint
CREATE INDEX "market_verification_requests_shipping_company_id_idx" ON "market_verification_requests" USING btree ("shipping_company_id" int8_ops);--> statement-breakpoint
CREATE INDEX "pgroonga_markets_search_vector_idx" ON "markets" USING pgroonga ("search_vector" pgroonga_text_full_text_search_ops_v2);--> statement-breakpoint
CREATE INDEX "idx_markets_exchange_rates_currency" ON "markets_exchange_rates" USING btree ("to_currency" enum_ops);--> statement-breakpoint
CREATE INDEX "idx_order_products_countries" ON "order_products" USING btree ("buyer_country" enum_ops,"seller_country" enum_ops);--> statement-breakpoint
CREATE INDEX "idx_order_products_cross_border" ON "order_products" USING btree ("is_cross_border" bool_ops);--> statement-breakpoint
CREATE INDEX "idx_order_products_route" ON "order_products" USING btree ("settlement_route" text_ops);--> statement-breakpoint
CREATE INDEX "idx_order_products_settlement_status" ON "order_products" USING btree ("settlement_status" text_ops);--> statement-breakpoint
CREATE INDEX "order_shipping_events_created_by_idx" ON "order_shipping_events" USING btree ("created_by" uuid_ops);--> statement-breakpoint
CREATE INDEX "order_shipping_status_arrival_processed_by_idx" ON "order_shipping_status" USING btree ("arrival_processed_by" uuid_ops);--> statement-breakpoint
CREATE INDEX "order_shipping_status_arrival_shipping_company_idx" ON "order_shipping_status" USING btree ("arrival_shipping_company" int8_ops);--> statement-breakpoint
CREATE INDEX "order_shipping_status_departure_processed_by_idx" ON "order_shipping_status" USING btree ("departure_processed_by" uuid_ops);--> statement-breakpoint
CREATE INDEX "order_shipping_status_departure_shipping_company_idx" ON "order_shipping_status" USING btree ("departure_shipping_company" int8_ops);--> statement-breakpoint
CREATE INDEX "idx_orders_status" ON "orders" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_orders_created_at" ON "orders" USING btree ("created_at" timestamptz_ops);--> statement-breakpoint
CREATE INDEX "idx_orders_user_id" ON "orders" USING btree ("user_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_orders_user_id_created_at" ON "orders" USING btree ("user_id" timestamptz_ops,"created_at" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_payment_events_occurred_at" ON "payment_events" USING btree ("occurred_at" timestamptz_ops);--> statement-breakpoint
CREATE INDEX "idx_payments_created_at" ON "payments" USING btree ("created_at" timestamptz_ops);--> statement-breakpoint
CREATE INDEX "idx_payments_currency" ON "payments" USING btree ("currency" enum_ops);--> statement-breakpoint
CREATE INDEX "idx_payments_currency_created_at" ON "payments" USING btree ("currency" timestamptz_ops,"created_at" enum_ops);--> statement-breakpoint
CREATE INDEX "idx_payments_currency_status" ON "payments" USING btree ("currency" enum_ops,"status" enum_ops);--> statement-breakpoint
CREATE INDEX "idx_payments_exchange_rate" ON "payments" USING btree ("exchange_rate_at_payment" numeric_ops) WHERE (exchange_rate_at_payment IS NOT NULL);--> statement-breakpoint
CREATE INDEX "idx_payments_gateway" ON "payments" USING btree ("gateway" enum_ops);--> statement-breakpoint
CREATE INDEX "idx_payments_local_amount" ON "payments" USING btree ("local_currency_amount" numeric_ops) WHERE (local_currency_amount IS NOT NULL);--> statement-breakpoint
CREATE INDEX "idx_payments_merchant_transaction_id" ON "payments" USING btree ("merchant_transaction_id" text_ops) WHERE (merchant_transaction_id IS NOT NULL);--> statement-breakpoint
CREATE INDEX "idx_payments_pg_fee" ON "payments" USING btree ("pg_fee" numeric_ops) WHERE (pg_fee > (0)::numeric);--> statement-breakpoint
CREATE INDEX "idx_payments_platform_fee" ON "payments" USING btree ("platform_fee" numeric_ops) WHERE (platform_fee > (0)::numeric);--> statement-breakpoint
CREATE INDEX "idx_payments_status" ON "payments" USING btree ("status" enum_ops);--> statement-breakpoint
CREATE INDEX "idx_payments_status_created_at" ON "payments" USING btree ("status" timestamptz_ops,"created_at" timestamptz_ops);--> statement-breakpoint
CREATE INDEX "idx_payments_transaction_id" ON "payments" USING btree ("transaction_id" text_ops) WHERE (transaction_id IS NOT NULL);--> statement-breakpoint
CREATE INDEX "idx_payments_user_id" ON "payments" USING btree ("user_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_payouts_cross_border" ON "payouts" USING btree ("is_cross_border" bool_ops);--> statement-breakpoint
CREATE INDEX "idx_payouts_gateway" ON "payouts" USING btree ("pg_gateway" enum_ops);--> statement-breakpoint
CREATE INDEX "idx_payouts_period" ON "payouts" USING btree ("period_start" date_ops,"period_end" date_ops);--> statement-breakpoint
CREATE INDEX "idx_payouts_route" ON "payouts" USING btree ("settlement_route" text_ops);--> statement-breakpoint
CREATE INDEX "idx_payouts_status" ON "payouts" USING btree ("status" text_ops);--> statement-breakpoint
CREATE INDEX "payouts_approved_by_idx" ON "payouts" USING btree ("approved_by" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_products_exchange_rates_currency" ON "products_exchange_rates" USING btree ("to_currency" enum_ops);--> statement-breakpoint
CREATE INDEX "refresh_tokens_instance_id_idx" ON "auth"."refresh_tokens" USING btree ("instance_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "refresh_tokens_instance_id_user_id_idx" ON "auth"."refresh_tokens" USING btree ("instance_id" text_ops,"user_id" text_ops);--> statement-breakpoint
CREATE INDEX "refresh_tokens_token_idx" ON "auth"."refresh_tokens" USING btree ("token" text_ops);--> statement-breakpoint
CREATE INDEX "idx_refund_requests_order_id" ON "refund_requests" USING btree ("order_id" int8_ops);--> statement-breakpoint
CREATE INDEX "idx_refund_requests_payment_id" ON "refund_requests" USING btree ("payment_id" int8_ops);--> statement-breakpoint
CREATE INDEX "idx_refund_requests_user_id" ON "refund_requests" USING btree ("user_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_refund_requests_status" ON "refund_requests" USING btree ("status" enum_ops);--> statement-breakpoint
CREATE INDEX "idx_refund_requests_type" ON "refund_requests" USING btree ("type" enum_ops);--> statement-breakpoint
CREATE INDEX "idx_refunds_payment_id" ON "refunds" USING btree ("payment_id" int8_ops);--> statement-breakpoint
CREATE INDEX "idx_refunds_refund_request_id" ON "refunds" USING btree ("refund_request_id" int8_ops);--> statement-breakpoint
CREATE INDEX "idx_refunds_status" ON "refunds" USING btree ("status" enum_ops);--> statement-breakpoint
CREATE INDEX "review_helpful_vote_voted_by_idx" ON "review_helpful_vote" USING btree ("voted_by" uuid_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "ux_review_helpful_vote_review_id_voted_by" ON "review_helpful_vote" USING btree ("review_id","voted_by");--> statement-breakpoint
CREATE INDEX "review_reports_handled_by_idx" ON "review_reports" USING btree ("handled_by" uuid_ops);--> statement-breakpoint
CREATE INDEX "review_reports_reported_by_idx" ON "review_reports" USING btree ("reported_by" uuid_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "ux_review_reports_review_id_reported_by" ON "review_reports" USING btree ("review_id","reported_by");--> statement-breakpoint
CREATE INDEX "reviews_customer_id_idx" ON "reviews" USING btree ("customer_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "reviews_product_id_idx" ON "reviews" USING btree ("product_id" int8_ops);--> statement-breakpoint
CREATE INDEX "idx_sellers_country" ON "sellers" USING btree ("country" enum_ops);--> statement-breakpoint
CREATE INDEX "idx_sellers_status" ON "sellers" USING btree ("status" text_ops);--> statement-breakpoint
CREATE INDEX "idx_settlement_banks_active" ON "settlement_banks" USING btree ("is_active" bool_ops);--> statement-breakpoint
CREATE INDEX "idx_settlement_banks_country" ON "settlement_banks" USING btree ("country" enum_ops);--> statement-breakpoint
CREATE INDEX "idx_settlement_banks_support" ON "settlement_banks" USING btree ("supports_domestic" bool_ops,"supports_international" bool_ops);--> statement-breakpoint
CREATE INDEX "users_instance_id_email_idx" ON "auth"."users" USING btree ("instance_id" text_ops,"email" text_ops);--> statement-breakpoint
CREATE INDEX "users_instance_id_idx" ON "auth"."users" USING btree ("instance_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_ghn_district_id" ON "vn_address_mapping" USING btree ("ghn_district_id" int4_ops);--> statement-breakpoint
CREATE INDEX "idx_ghn_province_id" ON "vn_address_mapping" USING btree ("ghn_province_id" int4_ops);--> statement-breakpoint
CREATE INDEX "idx_ghn_ward_code" ON "vn_address_mapping" USING btree ("ghn_ward_code" text_ops);--> statement-breakpoint
CREATE INDEX "idx_openapi_district_code" ON "vn_address_mapping" USING btree ("openapi_district_code" text_ops);--> statement-breakpoint
CREATE INDEX "idx_openapi_province_code" ON "vn_address_mapping" USING btree ("openapi_province_code" text_ops);--> statement-breakpoint
CREATE INDEX "idx_openapi_ward_code" ON "vn_address_mapping" USING btree ("openapi_ward_code" text_ops);--> statement-breakpoint
CREATE INDEX "idx_vn_address_mapping_search_text" ON "vn_address_mapping" USING gin ("search_text" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "idx_vtp_district_id" ON "vn_address_mapping" USING btree ("vtp_district_id" text_ops);--> statement-breakpoint
CREATE INDEX "idx_vtp_province_id" ON "vn_address_mapping" USING btree ("vtp_province_id" text_ops);--> statement-breakpoint
CREATE INDEX "idx_vtp_ward_id" ON "vn_address_mapping" USING btree ("vtp_ward_id" text_ops);--> statement-breakpoint
CREATE INDEX "idx_wishlist_customer_id" ON "wishlist" USING btree ("customer_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "wishlist_updated_at_idx" ON "wishlist" USING btree ("updated_at" timestamptz_ops);--> statement-breakpoint
CREATE INDEX "product_analytics_product_id_idx" ON "product_analytics" USING btree ("product_id");--> statement-breakpoint
CREATE INDEX "product_analytics_variant_id_idx" ON "product_analytics" USING btree ("variant_id");--> statement-breakpoint
CREATE INDEX "product_categories_product_id_idx" ON "product_categories" USING btree ("product_id");--> statement-breakpoint
CREATE INDEX "product_categories_category_id_idx" ON "product_categories" USING btree ("category_id");--> statement-breakpoint
CREATE INDEX "product_descriptions_product_id_idx" ON "product_descriptions" USING btree ("product_id" int8_ops);--> statement-breakpoint
CREATE INDEX "product_option_values_option_id_idx" ON "product_option_values" USING btree ("option_id" int8_ops);--> statement-breakpoint
CREATE INDEX "product_shipping_info_company_id_idx" ON "product_shipping_info" USING btree ("company_id" int8_ops);--> statement-breakpoint
CREATE INDEX "product_shipping_info_market_address_idx" ON "product_shipping_info" USING btree ("market_address" int8_ops);--> statement-breakpoint
CREATE INDEX "product_shipping_info_product_id_idx" ON "product_shipping_info" USING btree ("product_id" int8_ops);--> statement-breakpoint
CREATE INDEX "product_variant_options_variant_id_idx" ON "product_variant_options" USING btree ("variant_id" int8_ops);--> statement-breakpoint
CREATE INDEX "product_variant_options_value_id_idx" ON "product_variant_options" USING btree ("value_id" int8_ops);--> statement-breakpoint
CREATE INDEX "idx_product_variants_is_active" ON "product_variants" USING btree ("is_active" bool_ops);--> statement-breakpoint
CREATE INDEX "idx_product_variants_is_published" ON "product_variants" USING btree ("is_published" bool_ops);--> statement-breakpoint
CREATE INDEX "idx_product_variants_product_id" ON "product_variants" USING btree ("product_id" int8_ops);--> statement-breakpoint
CREATE INDEX "product_vectors_product_id_idx" ON "product_vectors" USING btree ("product_id");--> statement-breakpoint
CREATE INDEX "idx_products_currency_published" ON "products" USING btree ("currency" bool_ops,"is_published" bool_ops,"is_active" bool_ops) WHERE ((is_published = true) AND (is_active = true));--> statement-breakpoint
CREATE INDEX "idx_products_is_deleted" ON "products" USING btree ("is_deleted" bool_ops);--> statement-breakpoint
CREATE INDEX "idx_products_is_published" ON "products" USING btree ("is_published" bool_ops);--> statement-breakpoint
CREATE INDEX "idx_products_is_active" ON "products" USING btree ("is_active" bool_ops);--> statement-breakpoint
CREATE INDEX "idx_products_market_id" ON "products" USING btree ("market_id" int8_ops);--> statement-breakpoint
CREATE VIEW "public"."market_analytics_scores" AS (SELECT market_analytics_scores.market_id, market_analytics_scores.normalized_score, market_analytics_scores.last_updated FROM private.market_analytics_scores);--> statement-breakpoint
CREATE VIEW "public"."market_follow_counts" AS (SELECT DISTINCT ON (r.market_id) r.market_id, r.market_tag, r.market_name, r.follow_count, r.last_updated FROM private.market_follow_counts r ORDER BY r.market_id, r.last_updated DESC);--> statement-breakpoint
CREATE VIEW "private"."market_follow_trends" AS (SELECT mv_market_follow_trends.market_id, mv_market_follow_trends.market_tag, mv_market_follow_trends.market_name, mv_market_follow_trends.follow_date, mv_market_follow_trends.daily_follows, mv_market_follow_trends.cumulative_follows FROM private.mv_market_follow_trends);--> statement-breakpoint
CREATE VIEW "public"."market_ratings_view" AS (SELECT DISTINCT ON (r.market_id) r.market_id, r.rated_products_count, r.avg_rating, r.min_product_rating, r.max_product_rating, r.total_reviews, r.last_updated FROM private.market_ratings r ORDER BY r.market_id, r.last_updated DESC);--> statement-breakpoint
CREATE VIEW "public"."product_analytics_scores" AS (SELECT product_analytics_scores.product_id, product_analytics_scores.normalized_score, product_analytics_scores.last_updated FROM private.product_analytics_scores);--> statement-breakpoint
CREATE VIEW "public"."product_ratings_view" AS (SELECT DISTINCT ON (r.product_id) r.product_id, r.review_count, r.avg_rating, r.min_rating, r.max_rating, r.last_updated, r.rating_distribution FROM private.product_ratings_with_distribution r ORDER BY r.product_id, r.last_updated DESC);--> statement-breakpoint
CREATE VIEW "public"."product_wish_counts" AS (SELECT p.id AS product_id, p.display_name AS product_name, p.market_id, COALESCE(count(w.id), 0::bigint) AS wish_count, now() AS last_updated FROM products p LEFT JOIN wishlist w ON p.id = w.product_id GROUP BY p.id, p.display_name, p.market_id);--> statement-breakpoint
CREATE VIEW "private"."product_wish_trends" AS (SELECT mv_product_wish_trends.market_id, mv_product_wish_trends.market_tag, mv_product_wish_trends.market_name, mv_product_wish_trends.product_id, mv_product_wish_trends.product_name, mv_product_wish_trends.wish_date, mv_product_wish_trends.daily_wishes, mv_product_wish_trends.cumulative_wishes FROM private.mv_product_wish_trends);--> statement-breakpoint
CREATE VIEW "public"."v_cross_border_analytics" AS (SELECT date_trunc('month'::text, p.period_start::timestamp with time zone) AS period_month, p.period_label, p.settlement_route, p.pg_gateway, CASE WHEN p.settlement_route ~~ '%->%'::text THEN upper(SUBSTRING(p.settlement_route FROM 1 FOR POSITION(('->'::text) IN (p.settlement_route)) - 1)) ELSE 'DOMESTIC'::text END AS origin_country, CASE WHEN p.settlement_route ~~ '%->%'::text THEN upper(SUBSTRING(p.settlement_route FROM POSITION(('->'::text) IN (p.settlement_route)) + 2)) ELSE 'DOMESTIC'::text END AS destination_country, p.settlement_currency, count(*) AS total_payouts, count(*) FILTER (WHERE p.is_cross_border = true) AS cross_border_payouts, count(*) FILTER (WHERE p.is_cross_border = false) AS domestic_payouts, sum(p.gross_amount) AS total_gross_amount, sum(p.gross_amount) FILTER (WHERE p.is_cross_border = true) AS cross_border_gross_amount, sum(p.gross_amount) FILTER (WHERE p.is_cross_border = false) AS domestic_gross_amount, sum(p.exchange_fee) AS total_exchange_fee, avg(p.exchange_fee) FILTER (WHERE p.is_cross_border = true) AS avg_cross_border_exchange_fee, avg(p.exchange_rate) FILTER (WHERE p.exchange_rate IS NOT NULL) AS avg_exchange_rate, avg(p.remittance_fx) FILTER (WHERE p.remittance_fx IS NOT NULL) AS avg_remittance_fx, CASE WHEN count(*) > 0 THEN round(count(*) FILTER (WHERE p.is_cross_border = true)::numeric * 100.0 / count(*)::numeric, 2) ELSE 0::numeric END AS cross_border_ratio_percent, CASE WHEN sum(p.gross_amount) FILTER (WHERE p.is_cross_border = true) > 0::numeric THEN round(sum(p.exchange_fee) * 100.0 / sum(p.gross_amount) FILTER (WHERE p.is_cross_border = true), 2) ELSE 0::numeric END AS exchange_fee_rate_percent, CASE WHEN count(*) FILTER (WHERE p.is_cross_border = true) > 0 THEN round(count(*) FILTER (WHERE p.is_cross_border = true AND p.status = 'completed'::text)::numeric * 100.0 / count(*) FILTER (WHERE p.is_cross_border = true)::numeric, 2) ELSE 0::numeric END AS cross_border_success_rate_percent, avg(EXTRACT(epoch FROM p.processed_at - p.created_at) / 3600::numeric) FILTER (WHERE p.processed_at IS NOT NULL AND p.is_cross_border = true) AS avg_cross_border_processing_hours, avg(EXTRACT(epoch FROM p.processed_at - p.created_at) / 3600::numeric) FILTER (WHERE p.processed_at IS NOT NULL AND p.is_cross_border = false) AS avg_domestic_processing_hours, min(p.created_at) AS first_payout_created, max(p.created_at) AS last_payout_created, now() AS refreshed_at FROM payouts p WHERE p.created_at >= (now() - '1 year'::interval) GROUP BY (date_trunc('month'::text, p.period_start::timestamp with time zone)), p.period_label, p.settlement_route, p.pg_gateway, p.settlement_currency);--> statement-breakpoint
CREATE VIEW "public"."v_market_follower_stats" AS (SELECT m.id AS market_id, m.tag AS market_tag, m.en_name AS market_en_name, m.country AS market_country, count(mf.id) AS total_followers, count(mf.id) FILTER (WHERE mf.created_at >= (now() - '30 days'::interval)) AS new_followers_30d, count(mf.id) FILTER (WHERE mf.created_at >= (now() - '7 days'::interval)) AS new_followers_7d, count(mf.id) FILTER (WHERE mf.created_at >= (now() - '1 day'::interval)) AS new_followers_1d, max(mf.created_at) AS last_followed_at, min(mf.created_at) AS first_followed_at FROM markets m LEFT JOIN market_followers mf ON mf.market_id = m.id GROUP BY m.id, m.tag, m.en_name, m.country);--> statement-breakpoint
CREATE VIEW "public"."v_market_followers_detail" AS (SELECT mf.id, mf.market_id, mf.customer_id, mf.created_at, m.tag AS market_tag, m.en_name AS market_en_name, m.country AS market_country, c.id AS customer_id_ref, c.created_at AS customer_joined_at FROM market_followers mf JOIN markets m ON m.id = mf.market_id JOIN customers c ON c.id = mf.customer_id);--> statement-breakpoint
CREATE VIEW "public"."v_market_settlement_dashboard" AS (SELECT m.id AS market_id, m.en_name AS market_name, m.country AS market_country, ms.status AS market_status, ms.minimum_payout_amount, ms.currency AS preferred_currency, ms.verification_status AS settlement_verification_status, count(p.id) AS total_payouts, sum(p.gross_amount) AS total_gross_amount, sum(p.net_amount) AS total_net_amount, sum(p.platform_fee) AS total_platform_fee, sum(p.pg_fee) AS total_pg_fee, sum(p.exchange_fee) AS total_exchange_fee, count(p.id) FILTER (WHERE p.created_at >= (now() - '3 mons'::interval)) AS last_3m_payouts, sum(p.net_amount) FILTER (WHERE p.created_at >= (now() - '3 mons'::interval)) AS last_3m_net_amount, count(p.id) FILTER (WHERE p.created_at >= (now() - '30 days'::interval)) AS last_30d_payouts, sum(p.net_amount) FILTER (WHERE p.created_at >= (now() - '30 days'::interval)) AS last_30d_net_amount, count(p.id) FILTER (WHERE p.status = 'draft'::text) AS draft_payouts, count(p.id) FILTER (WHERE p.status = 'pending_approval'::text) AS pending_payouts, count(p.id) FILTER (WHERE p.status = 'approved'::text) AS approved_payouts, count(p.id) FILTER (WHERE p.status = 'processing'::text) AS processing_payouts, count(p.id) FILTER (WHERE p.status = 'completed'::text) AS completed_payouts, count(p.id) FILTER (WHERE p.status = 'failed'::text) AS failed_payouts, count(p.id) FILTER (WHERE p.is_cross_border = true) AS cross_border_payouts, sum(p.net_amount) FILTER (WHERE p.is_cross_border = true) AS cross_border_net_amount, avg(p.net_amount) AS avg_payout_amount, max(p.created_at) AS last_payout_created, max(p.processed_at) AS last_payout_processed, CASE WHEN EXTRACT(day FROM now()) <= 15::numeric THEN date_trunc('month'::text, now()) + '24 days'::interval ELSE date_trunc('month'::text, now() + '1 mon'::interval) + '9 days'::interval END AS next_payout_date, CASE WHEN ms.status = 'active'::text AND ms.verification_status = 'verified'::text THEN true ELSE false END AS can_payout, m.created_at AS market_created_at, now() AS refreshed_at FROM markets m LEFT JOIN market_settlements ms ON ms.market_id = m.id LEFT JOIN payouts p ON p.market_id = m.id WHERE COALESCE(ms.status, 'active'::text) <> 'suspended'::text GROUP BY m.id, m.en_name, m.country, ms.status, ms.minimum_payout_amount, ms.currency, ms.verification_status, m.created_at);--> statement-breakpoint
CREATE VIEW "public"."v_settlement_dashboard" AS (SELECT count(*) FILTER (WHERE p.created_at >= CURRENT_DATE) AS today_payouts, sum(p.net_amount) FILTER (WHERE p.created_at >= CURRENT_DATE) AS today_net_amount, count(*) FILTER (WHERE p.created_at >= date_trunc('week'::text, now())) AS this_week_payouts, sum(p.net_amount) FILTER (WHERE p.created_at >= date_trunc('week'::text, now())) AS this_week_net_amount, count(*) FILTER (WHERE p.created_at >= date_trunc('month'::text, now())) AS this_month_payouts, sum(p.net_amount) FILTER (WHERE p.created_at >= date_trunc('month'::text, now())) AS this_month_net_amount, count(*) FILTER (WHERE p.status = 'draft'::text) AS draft_payouts, count(*) FILTER (WHERE p.status = 'pending_approval'::text) AS pending_approval_payouts, count(*) FILTER (WHERE p.status = 'approved'::text) AS approved_payouts, count(*) FILTER (WHERE p.status = 'processing'::text) AS processing_payouts, count(*) FILTER (WHERE p.status = 'completed'::text) AS completed_payouts, count(*) FILTER (WHERE p.status = 'failed'::text) AS failed_payouts, sum(p.net_amount) FILTER (WHERE p.status = ANY (ARRAY['draft'::text, 'pending_approval'::text, 'approved'::text])) AS pending_net_amount, sum(p.net_amount) FILTER (WHERE p.status = 'completed'::text) AS completed_net_amount, count(*) FILTER (WHERE p.is_cross_border = true) AS cross_border_payouts, sum(p.net_amount) FILTER (WHERE p.is_cross_border = true) AS cross_border_net_amount, count(*) FILTER (WHERE p.pg_gateway = 'megapay'::payment_gateway) AS megapay_payouts, count(*) FILTER (WHERE p.pg_gateway = 'toss'::payment_gateway) AS toss_payouts, sum(p.net_amount) FILTER (WHERE p.pg_gateway = 'megapay'::payment_gateway) AS megapay_net_amount, sum(p.net_amount) FILTER (WHERE p.pg_gateway = 'toss'::payment_gateway) AS toss_net_amount, sum(p.net_amount) FILTER (WHERE p.settlement_currency = 'VND'::currency) AS vnd_net_amount, sum(p.net_amount) FILTER (WHERE p.settlement_currency = 'KRW'::currency) AS krw_net_amount, sum(p.net_amount) FILTER (WHERE p.settlement_currency = 'USD'::currency) AS usd_net_amount, avg(p.net_amount) AS avg_payout_amount, avg(p.exchange_fee) FILTER (WHERE p.is_cross_border = true) AS avg_cross_border_exchange_fee, max(p.created_at) AS last_payout_created, max(p.processed_at) AS last_payout_processed, count(DISTINCT p.market_id) AS total_markets, count(DISTINCT p.market_id) FILTER (WHERE p.created_at >= CURRENT_DATE) AS today_active_markets, now() AS refreshed_at FROM payouts p WHERE p.created_at >= (now() - '6 mons'::interval));--> statement-breakpoint
CREATE MATERIALIZED VIEW "private"."market_analytics_scores" AS (SELECT p.market_id, avg(pas.normalized_score) AS normalized_score, now() AS last_updated FROM private.product_analytics_scores pas JOIN products p ON pas.product_id = p.id GROUP BY p.market_id);--> statement-breakpoint
CREATE MATERIALIZED VIEW "private"."market_follow_counts" AS (SELECT m.id AS market_id, m.tag AS market_tag, m.en_name AS market_name, COALESCE(count(mf.id), 0::bigint) AS follow_count, now() AS last_updated FROM markets m LEFT JOIN market_followers mf ON m.id = mf.market_id GROUP BY m.id, m.tag, m.en_name);--> statement-breakpoint
CREATE MATERIALIZED VIEW "private"."market_ratings" AS (SELECT p.market_id, count(DISTINCT pr.product_id) AS rated_products_count, round(avg(pr.avg_rating), 2) AS avg_rating, min(pr.avg_rating) AS min_product_rating, max(pr.avg_rating) AS max_product_rating, sum(pr.review_count) AS total_reviews, now() AS last_updated FROM private.product_ratings_with_distribution pr JOIN products p ON pr.product_id = p.id GROUP BY p.market_id);--> statement-breakpoint
CREATE MATERIALIZED VIEW "private"."mv_market_follow_trends" AS (SELECT mf.market_id, m.tag AS market_tag, m.en_name AS market_name, date(mf.created_at) AS follow_date, count(*) AS daily_follows, sum(count(*)) OVER (PARTITION BY mf.market_id ORDER BY (date(mf.created_at)) ROWS UNBOUNDED PRECEDING)::bigint AS cumulative_follows FROM market_followers mf JOIN markets m ON mf.market_id = m.id GROUP BY mf.market_id, m.tag, m.en_name, (date(mf.created_at)) UNION ALL SELECT m.id AS market_id, m.tag AS market_tag, m.en_name AS market_name, CURRENT_DATE AS follow_date, 0 AS daily_follows, 0::bigint AS cumulative_follows FROM markets m WHERE NOT (EXISTS ( SELECT 1 FROM market_followers mf2 WHERE mf2.market_id = m.id)) ORDER BY 1, 4);--> statement-breakpoint
CREATE MATERIALIZED VIEW "private"."mv_product_wish_trends" AS (SELECT p.market_id, m.tag AS market_tag, m.en_name AS market_name, w.product_id, p.display_name AS product_name, date(w.created_at) AS wish_date, count(*) AS daily_wishes, sum(count(*)) OVER (PARTITION BY w.product_id ORDER BY (date(w.created_at)) ROWS UNBOUNDED PRECEDING)::bigint AS cumulative_wishes FROM wishlist w JOIN products p ON w.product_id = p.id JOIN markets m ON p.market_id = m.id GROUP BY p.market_id, m.tag, m.en_name, w.product_id, p.display_name, (date(w.created_at)) UNION ALL SELECT p.market_id, m.tag AS market_tag, m.en_name AS market_name, p.id AS product_id, p.display_name AS product_name, CURRENT_DATE AS wish_date, 0 AS daily_wishes, 0::bigint AS cumulative_wishes FROM products p JOIN markets m ON p.market_id = m.id WHERE NOT (EXISTS ( SELECT 1 FROM wishlist w2 WHERE w2.product_id = p.id)) ORDER BY 1, 4, 6);--> statement-breakpoint
CREATE MATERIALIZED VIEW "private"."mv_settlement_period_stats" AS (SELECT date_trunc('month'::text, p.period_start::timestamp with time zone) AS period_month, p.period_label, p.period_start, p.period_end, p.pg_gateway, p.settlement_currency, count(*) AS total_payouts, count(DISTINCT p.market_id) AS unique_markets, sum(p.gross_amount) AS total_gross_amount, sum(p.platform_fee) AS total_platform_fee, sum(p.pg_fee) AS total_pg_fee, sum(p.exchange_fee) AS total_exchange_fee, sum(p.net_amount) AS total_net_amount, avg(p.gross_amount) AS avg_gross_amount, avg(p.net_amount) AS avg_net_amount, count(*) FILTER (WHERE p.status = 'draft'::text) AS draft_count, count(*) FILTER (WHERE p.status = 'pending_approval'::text) AS pending_approval_count, count(*) FILTER (WHERE p.status = 'approved'::text) AS approved_count, count(*) FILTER (WHERE p.status = 'processing'::text) AS processing_count, count(*) FILTER (WHERE p.status = 'completed'::text) AS completed_count, count(*) FILTER (WHERE p.status = 'failed'::text) AS failed_count, count(*) FILTER (WHERE p.is_cross_border = true) AS cross_border_count, count(*) FILTER (WHERE p.is_cross_border = false) AS domestic_count, sum(p.gross_amount) FILTER (WHERE p.is_cross_border = true) AS cross_border_gross_amount, sum(p.gross_amount) FILTER (WHERE p.is_cross_border = false) AS domestic_gross_amount, CASE WHEN count(*) > 0 THEN round(count(*) FILTER (WHERE p.is_cross_border = true)::numeric * 100.0 / count(*)::numeric, 2) ELSE 0::numeric END AS cross_border_ratio_percent, CASE WHEN sum(p.gross_amount) > 0::numeric THEN round((sum(p.platform_fee) + sum(p.pg_fee)) * 100.0 / sum(p.gross_amount), 2) ELSE 0::numeric END AS total_fee_rate_percent, min(p.created_at) AS first_payout_created, max(p.created_at) AS last_payout_created, count(*) FILTER (WHERE p.created_at >= (now() - '24:00:00'::interval)) AS last_24h_count, now() AS refreshed_at FROM payouts p GROUP BY (date_trunc('month'::text, p.period_start::timestamp with time zone)), p.period_label, p.period_start, p.period_end, p.pg_gateway, p.settlement_currency);--> statement-breakpoint
CREATE MATERIALIZED VIEW "private"."mv_settlement_route_stats" AS (SELECT p.settlement_route, p.pg_gateway, p.is_cross_border, date_trunc('month'::text, p.period_start::timestamp with time zone) AS period_month, CASE WHEN p.settlement_route ~~ 'domestic_%'::text THEN upper(SUBSTRING(p.settlement_route FROM 10)) WHEN p.settlement_route ~~ '%->%'::text THEN upper(SUBSTRING(p.settlement_route FROM 1 FOR POSITION(('->'::text) IN (p.settlement_route)) - 1)) ELSE 'UNKNOWN'::text END AS origin_country, CASE WHEN p.settlement_route ~~ 'domestic_%'::text THEN upper(SUBSTRING(p.settlement_route FROM 10)) WHEN p.settlement_route ~~ '%->%'::text THEN upper(SUBSTRING(p.settlement_route FROM POSITION(('->'::text) IN (p.settlement_route)) + 2)) ELSE 'UNKNOWN'::text END AS destination_country, p.settlement_currency, count(*) AS total_payouts, count(DISTINCT p.market_id) AS unique_markets, sum(p.gross_amount) AS total_gross_amount, sum(p.platform_fee) AS total_platform_fee, sum(p.pg_fee) AS total_pg_fee, sum(p.exchange_fee) AS total_exchange_fee, sum(p.net_amount) AS total_net_amount, avg(p.gross_amount) AS avg_gross_amount, avg(p.net_amount) AS avg_net_amount, avg(p.exchange_fee) AS avg_exchange_fee, CASE WHEN count(*) > 0 THEN round(count(*) FILTER (WHERE p.status = 'completed'::text)::numeric * 100.0 / count(*)::numeric, 2) ELSE 0::numeric END AS success_rate_percent, CASE WHEN sum(p.gross_amount) > 0::numeric THEN round(sum(p.exchange_fee) * 100.0 / sum(p.gross_amount), 2) ELSE 0::numeric END AS exchange_fee_rate_percent, count(*) FILTER (WHERE p.status = 'completed'::text) AS completed_count, count(*) FILTER (WHERE p.status = 'failed'::text) AS failed_count, count(*) FILTER (WHERE p.status = 'processing'::text) AS processing_count, min(p.created_at) AS first_payout_created, max(p.created_at) AS last_payout_created, now() AS refreshed_at FROM payouts p GROUP BY p.settlement_route, p.pg_gateway, p.is_cross_border, (date_trunc('month'::text, p.period_start::timestamp with time zone)), p.settlement_currency);--> statement-breakpoint
CREATE MATERIALIZED VIEW "private"."product_analytics_scores" AS (WITH event_counts_with_decay AS ( SELECT product_analytics.product_id, sum( CASE WHEN product_analytics.event = 'view'::text THEN 0::numeric * exp('-0.05'::numeric * EXTRACT(day FROM now() - product_analytics.created_at)) ELSE 0::numeric END) AS view_count, sum( CASE WHEN product_analytics.event = 'click'::text THEN 1::numeric * exp('-0.05'::numeric * EXTRACT(day FROM now() - product_analytics.created_at)) ELSE 0::numeric END) AS click_count, sum( CASE WHEN product_analytics.event = 'wish'::text THEN 2::numeric * exp('-0.05'::numeric * EXTRACT(day FROM now() - product_analytics.created_at)) ELSE 0::numeric END) AS wish_count, sum( CASE WHEN product_analytics.event = 'cart'::text THEN 2::numeric * exp('-0.05'::numeric * EXTRACT(day FROM now() - product_analytics.created_at)) ELSE 0::numeric END) AS cart_count, sum( CASE WHEN product_analytics.event = 'purchase'::text THEN 5::numeric * exp('-0.05'::numeric * EXTRACT(day FROM now() - product_analytics.created_at)) ELSE 0::numeric END) AS purchase_count, count( CASE WHEN product_analytics.event = 'view'::text THEN 1 ELSE NULL::integer END) AS raw_view_count, count( CASE WHEN product_analytics.event = 'click'::text THEN 1 ELSE NULL::integer END) AS raw_click_count, count( CASE WHEN product_analytics.event = 'wish'::text THEN 1 ELSE NULL::integer END) AS raw_wish_count, count( CASE WHEN product_analytics.event = 'cart'::text THEN 1 ELSE NULL::integer END) AS raw_cart_count, count( CASE WHEN product_analytics.event = 'purchase'::text THEN 1 ELSE NULL::integer END) AS raw_purchase_count FROM product_analytics WHERE product_analytics.product_id IS NOT NULL AND product_analytics.created_at > (CURRENT_DATE - '30 days'::interval) GROUP BY product_analytics.product_id ), total_scores AS ( SELECT event_counts_with_decay.product_id, event_counts_with_decay.view_count + event_counts_with_decay.click_count + event_counts_with_decay.wish_count + event_counts_with_decay.cart_count + event_counts_with_decay.purchase_count AS total_score, event_counts_with_decay.raw_view_count, event_counts_with_decay.raw_click_count, event_counts_with_decay.raw_wish_count, event_counts_with_decay.raw_cart_count, event_counts_with_decay.raw_purchase_count FROM event_counts_with_decay ), max_score AS ( SELECT GREATEST(1::numeric, max(total_scores_1.total_score)) AS max_score_value FROM total_scores total_scores_1 ) SELECT total_scores.product_id, total_scores.total_score, total_scores.total_score::double precision / max_score.max_score_value::double precision AS normalized_score, total_scores.raw_view_count, total_scores.raw_click_count, total_scores.raw_wish_count, total_scores.raw_cart_count, total_scores.raw_purchase_count, now() AS last_updated FROM total_scores, max_score ORDER BY (total_scores.total_score::double precision / max_score.max_score_value::double precision) DESC);--> statement-breakpoint
CREATE MATERIALIZED VIEW "private"."product_ratings" AS (SELECT reviews.product_id, count(*) AS review_count, round(avg(reviews.rating), 2) AS avg_rating, min(reviews.rating) AS min_rating, max(reviews.rating) AS max_rating, now() AS last_updated FROM reviews WHERE reviews.is_hidden = false GROUP BY reviews.product_id);--> statement-breakpoint
CREATE MATERIALIZED VIEW "private"."product_ratings_with_distribution" AS (SELECT r.product_id, count(*) AS review_count, round(avg(r.rating), 2) AS avg_rating, min(r.rating) AS min_rating, max(r.rating) AS max_rating, jsonb_build_object('1', count(*) FILTER (WHERE r.rating = 1::numeric), '2', count(*) FILTER (WHERE r.rating = 2::numeric), '3', count(*) FILTER (WHERE r.rating = 3::numeric), '4', count(*) FILTER (WHERE r.rating = 4::numeric), '5', count(*) FILTER (WHERE r.rating = 5::numeric)) AS rating_distribution, now() AS last_updated FROM reviews r WHERE r.is_hidden = false GROUP BY r.product_id);--> statement-breakpoint
CREATE MATERIALIZED VIEW "private"."review_helpful_summary" AS (SELECT review_helpful_vote.review_id, count(*) FILTER (WHERE review_helpful_vote.helpful = true) AS helpful_count, count(*) FILTER (WHERE review_helpful_vote.helpful = false) AS unhelpful_count FROM review_helpful_vote GROUP BY review_helpful_vote.review_id);--> statement-breakpoint
CREATE POLICY "Admin, Manager: bypass" ON "banners" AS PERMISSIVE FOR ALL TO "authenticated" USING ((( SELECT role() AS role) = ANY (ARRAY['admin'::text, 'manager'::text])));--> statement-breakpoint
CREATE POLICY "All: can view banner" ON "banners" AS PERMISSIVE FOR SELECT TO public;--> statement-breakpoint
CREATE POLICY "Admin, Manager: bypass" ON "bundles" AS PERMISSIVE FOR ALL TO "authenticated" USING ((( SELECT role() AS role) = ANY (ARRAY['admin'::text, 'manager'::text])));--> statement-breakpoint
CREATE POLICY "Allow all to read bundles" ON "bundles" AS PERMISSIVE FOR SELECT TO public;--> statement-breakpoint
CREATE POLICY "Allow user to access their own cart" ON "cart_items" AS PERMISSIVE FOR ALL TO public USING ((( SELECT auth.uid() AS uid) = customer_id));--> statement-breakpoint
CREATE POLICY "Allow all to read categories" ON "categories" AS PERMISSIVE FOR SELECT TO public USING (true);--> statement-breakpoint
CREATE POLICY "Admin, Manager: bypass" ON "categories" AS PERMISSIVE FOR ALL TO "authenticated";--> statement-breakpoint
CREATE POLICY "Only admins and coupon issuers can view analytics" ON "coupon_analytics" AS PERMISSIVE FOR SELECT TO public USING (((( SELECT role() AS role) = ANY (ARRAY['admin'::text, 'manager'::text])) OR (coupon_id IN ( SELECT coupons.id
   FROM coupons
  WHERE (coupons.issued_by_market_id IN ( SELECT ms.market_id
           FROM market_sellers ms
          WHERE (ms.seller_id = ( SELECT auth.uid() AS uid))))))));--> statement-breakpoint
CREATE POLICY "this analytics must be inserted by adminSupabase" ON "coupon_analytics" AS PERMISSIVE FOR INSERT TO public;--> statement-breakpoint
CREATE POLICY "Admin, Manager: bypass" ON "coupons" AS PERMISSIVE FOR ALL TO "authenticated" USING ((( SELECT role() AS role) = ANY (ARRAY['admin'::text, 'manager'::text])));--> statement-breakpoint
CREATE POLICY "Coupons are viewable by everyone when active" ON "coupons" AS PERMISSIVE FOR SELECT TO public;--> statement-breakpoint
CREATE POLICY "Admin, Manager: bypass" ON "coupons_downloads" AS PERMISSIVE FOR ALL TO "authenticated" USING (( SELECT (( SELECT role() AS role) = ANY (ARRAY['admin'::text, 'manager'::text]))));--> statement-breakpoint
CREATE POLICY "Users can download coupons for themselves" ON "coupons_downloads" AS PERMISSIVE FOR INSERT TO public;--> statement-breakpoint
CREATE POLICY "Users can view their own coupon downloads" ON "coupons_downloads" AS PERMISSIVE FOR SELECT TO public;--> statement-breakpoint
CREATE POLICY "All: can view currency_rounding_rule" ON "currency_rounding_rule" AS PERMISSIVE FOR SELECT TO public USING (true);--> statement-breakpoint
CREATE POLICY "customer: can access,modify their own addresses" ON "customer_address" AS PERMISSIVE FOR ALL TO public USING (((( SELECT role() AS role) = 'customer'::text) AND (( SELECT auth.uid() AS uid) = customer_id)));--> statement-breakpoint
CREATE POLICY "Customer: can view their own code" ON "customer_service_codes" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((( SELECT auth.uid() AS uid) = customer_id));--> statement-breakpoint
CREATE POLICY "Allow customer to read their own profile" ON "customers" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((( SELECT auth.uid() AS uid) = id));--> statement-breakpoint
CREATE POLICY "Allow user to update their own profile" ON "customers" AS PERMISSIVE FOR UPDATE TO public;--> statement-breakpoint
CREATE POLICY "All: can view global_exchange_rates" ON "global_exchange_rates" AS PERMISSIVE FOR SELECT TO public USING (true);--> statement-breakpoint
CREATE POLICY "마켓에 속한 셀러만 크레딧 로그 조회 가능" ON "market_ad_credit_logs" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((( SELECT private.is_market_owner(market_ad_credit_logs.market_id) AS is_market_owner) AND (( SELECT m.status
   FROM markets m
  WHERE (m.id = m.id)) = 'verified'::market_status)));--> statement-breakpoint
CREATE POLICY "마켓에 속한 셀러만 크레딧 확인 가능" ON "market_ad_credits" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((( SELECT private.is_market_owner(market_ad_credits.market_id) AS is_market_owner) AND (( SELECT m.status
   FROM markets m
  WHERE (m.id = m.id)) = 'verified'::market_status)));--> statement-breakpoint
CREATE POLICY "Seller: can access,modify their own market's address" ON "market_address" AS PERMISSIVE FOR ALL TO "authenticated" USING (((( SELECT role() AS role) = 'seller'::text) AND ( SELECT private.is_market_owner(market_address.market_id) AS is_market_owner)));--> statement-breakpoint
CREATE POLICY "Seller: can view their own bank accoun" ON "market_bank_accounts" AS PERMISSIVE FOR SELECT TO public USING (( SELECT private.is_market_owner(market_bank_accounts.market_id) AS is_market_owner));--> statement-breakpoint
CREATE POLICY "Admin, Manager: bypass" ON "market_business_info" AS PERMISSIVE FOR ALL TO "authenticated" USING ((( SELECT role() AS role) = ANY (ARRAY['admin'::text, 'manager'::text])));--> statement-breakpoint
CREATE POLICY "All: can read market_business_info" ON "market_business_info" AS PERMISSIVE FOR SELECT TO public;--> statement-breakpoint
CREATE POLICY "Admin, Manager: bypass" ON "market_categories" AS PERMISSIVE FOR ALL TO "authenticated" USING ((( SELECT role() AS role) = ANY (ARRAY['admin'::text, 'manager'::text])));--> statement-breakpoint
CREATE POLICY "모든 사람 마켓 카테고리 조회 가능" ON "market_categories" AS PERMISSIVE FOR SELECT TO public;--> statement-breakpoint
CREATE POLICY "market_followers_delete_policy" ON "market_followers" AS PERMISSIVE FOR DELETE TO public USING (((( SELECT role() AS role) = 'customer'::text) AND (( SELECT auth.uid() AS uid) = customer_id)));--> statement-breakpoint
CREATE POLICY "market_followers_insert_policy" ON "market_followers" AS PERMISSIVE FOR INSERT TO public;--> statement-breakpoint
CREATE POLICY "market_followers_select_policy" ON "market_followers" AS PERMISSIVE FOR SELECT TO public;--> statement-breakpoint
CREATE POLICY "Everyone can read market's inquiry_info" ON "market_inquiry_info" AS PERMISSIVE FOR SELECT TO public USING (true);--> statement-breakpoint
CREATE POLICY "Seller: can insert inquiry info" ON "market_inquiry_info" AS PERMISSIVE FOR INSERT TO public;--> statement-breakpoint
CREATE POLICY "Seller: can insert own market's inquiry_info" ON "market_inquiry_info" AS PERMISSIVE FOR ALL TO "authenticated";--> statement-breakpoint
CREATE POLICY "Seller: can modify inquiry info" ON "market_inquiry_info" AS PERMISSIVE FOR UPDATE TO public;--> statement-breakpoint
CREATE POLICY "Allow all to view market names" ON "market_names" AS PERMISSIVE FOR SELECT TO public USING (true);--> statement-breakpoint
CREATE POLICY "Seller: can manage their market_names" ON "market_names" AS PERMISSIVE FOR ALL TO "authenticated";--> statement-breakpoint
CREATE POLICY "Verified 상태여야 마켓의 공개 여부 변경 가능" ON "market_publications" AS PERMISSIVE FOR UPDATE TO public USING (( SELECT (private.is_market_owner(market_publications.market_id) AND ( SELECT (( SELECT m.status
                   FROM markets m
                  WHERE (m.id = market_publications.market_id)) = 'verified'::market_status)))));--> statement-breakpoint
CREATE POLICY "마켓 소유주 조회 가능" ON "market_sellers" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((( SELECT auth.uid() AS uid) = seller_id));--> statement-breakpoint
CREATE POLICY "마켓에 속한 셀러 정산정보 조회" ON "market_settlements" AS PERMISSIVE FOR SELECT TO public USING ((( SELECT private.is_market_owner(market_settlements.market_id) AS is_market_owner) AND (( SELECT m.status
   FROM markets m
  WHERE (m.id = m.id)) = 'verified'::market_status)));--> statement-breakpoint
CREATE POLICY "market_shipping_info_policy" ON "market_shipping_info" AS PERMISSIVE FOR ALL TO public USING (((( SELECT role() AS role) = 'seller'::text) AND ( SELECT private.is_market_owner(market_shipping_info.market_id) AS is_market_owner)));--> statement-breakpoint
CREATE POLICY "셀러: 마켓 입점 폼 제출 가능" ON "market_verification_requests" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((( SELECT role() AS role) = 'seller'::text) AND ((status = 'writing'::text) OR (status = 'pending'::text))));--> statement-breakpoint
CREATE POLICY "셀러: 입점 폼 작성 완료 설정 가능" ON "market_verification_requests" AS PERMISSIVE FOR UPDATE TO public;--> statement-breakpoint
CREATE POLICY "제출한 사람이 조회 가능" ON "market_verification_requests" AS PERMISSIVE FOR SELECT TO "authenticated";--> statement-breakpoint
CREATE POLICY "Allow all to view market if it is published" ON "markets" AS PERMISSIVE FOR SELECT TO public USING (((status = 'verified'::market_status) AND is_active));--> statement-breakpoint
CREATE POLICY "Seller: can manage their own market" ON "markets" AS PERMISSIVE FOR UPDATE TO public;--> statement-breakpoint
CREATE POLICY "Seller: can manage their markets' exchange rate" ON "markets_exchange_rates" AS PERMISSIVE FOR ALL TO "authenticated" USING (( SELECT private.is_market_owner(markets_exchange_rates.market_id) AS is_market_owner));--> statement-breakpoint
CREATE POLICY "모든 사람 마켓 적용 환율 조회 가능" ON "markets_exchange_rates" AS PERMISSIVE FOR SELECT TO public;--> statement-breakpoint
CREATE POLICY "Admin, Manager: bypass" ON "order_products" AS PERMISSIVE FOR ALL TO "authenticated" USING ((( SELECT role() AS role) = ANY (ARRAY['manager'::text, 'admin'::text])));--> statement-breakpoint
CREATE POLICY "Admin, Manager: bypass" ON "order_shipping_events" AS PERMISSIVE FOR ALL TO "authenticated" USING ((( SELECT role() AS role) = ANY (ARRAY['manager'::text, 'admin'::text])));--> statement-breakpoint
CREATE POLICY "Admin, Manager: bypass" ON "order_shipping_status" AS PERMISSIVE FOR ALL TO public USING ((( SELECT role() AS role) = ANY (ARRAY['manager'::text, 'admin'::text])));--> statement-breakpoint
CREATE POLICY "Admin, Manager: bypass" ON "orders" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((( SELECT role() AS role) = ANY (ARRAY['manager'::text, 'admin'::text])));--> statement-breakpoint
CREATE POLICY "Service role full access on customer_service_codes" ON "payment_drafts" AS PERMISSIVE FOR ALL TO "service_role" USING (true);--> statement-breakpoint
CREATE POLICY "Service role full access on payment_drafts" ON "payment_drafts" AS PERMISSIVE FOR ALL TO "service_role";--> statement-breakpoint
CREATE POLICY "Users can delete own payment drafts" ON "payment_drafts" AS PERMISSIVE FOR DELETE TO "authenticated";--> statement-breakpoint
CREATE POLICY "Users can insert own payment drafts" ON "payment_drafts" AS PERMISSIVE FOR INSERT TO "authenticated";--> statement-breakpoint
CREATE POLICY "Users can read own payment drafts" ON "payment_drafts" AS PERMISSIVE FOR SELECT TO "authenticated";--> statement-breakpoint
CREATE POLICY "Users can update own payment drafts" ON "payment_drafts" AS PERMISSIVE FOR UPDATE TO "authenticated";--> statement-breakpoint
CREATE POLICY "마켓만 상품 적용 환율 수정 가능" ON "products_exchange_rates" AS PERMISSIVE FOR ALL TO "authenticated" USING (( SELECT private.is_product_owner(products_exchange_rates.product_id) AS is_product_owner));--> statement-breakpoint
CREATE POLICY "모든 사람 상품 적용 환율 조회 가능" ON "products_exchange_rates" AS PERMISSIVE FOR SELECT TO public;--> statement-breakpoint
CREATE POLICY "User: can edit their own profiies + CLS is applied in trg" ON "profiles" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ((( SELECT auth.uid() AS uid) = id));--> statement-breakpoint
CREATE POLICY "User: can view their own profiles" ON "profiles" AS PERMISSIVE FOR SELECT TO "authenticated";--> statement-breakpoint
CREATE POLICY "User can delete their own vote" ON "review_helpful_vote" AS PERMISSIVE FOR DELETE TO public USING ((( SELECT auth.uid() AS uid) = voted_by));--> statement-breakpoint
CREATE POLICY "Users can insert review_vote" ON "review_helpful_vote" AS PERMISSIVE FOR INSERT TO public;--> statement-breakpoint
CREATE POLICY "Admin, Manager: bypass" ON "review_reports" AS PERMISSIVE FOR ALL TO public USING ((( SELECT role() AS role) = ANY (ARRAY['admin'::text, 'manager'::text])));--> statement-breakpoint
CREATE POLICY "users can report reviews" ON "review_reports" AS PERMISSIVE FOR INSERT TO "authenticated";--> statement-breakpoint
CREATE POLICY "users can view own reports" ON "review_reports" AS PERMISSIVE FOR SELECT TO "authenticated";--> statement-breakpoint
CREATE POLICY "Allow all to read reviews" ON "reviews" AS PERMISSIVE FOR SELECT TO public USING ((NOT is_hidden));--> statement-breakpoint
CREATE POLICY "Customer can delete their own reviews" ON "reviews" AS PERMISSIVE FOR DELETE TO public;--> statement-breakpoint
CREATE POLICY "Customer can insert reviews" ON "reviews" AS PERMISSIVE FOR INSERT TO public;--> statement-breakpoint
CREATE POLICY "셀러: 자기 자신 수정 가능" ON "sellers" AS PERMISSIVE FOR UPDATE TO public USING ((id = ( SELECT auth.uid() AS uid)));--> statement-breakpoint
CREATE POLICY "셀러: 자기 자신 조회 가능" ON "sellers" AS PERMISSIVE FOR SELECT TO public;--> statement-breakpoint
CREATE POLICY "셀러: 정산 은행 종류 확인 가능" ON "settlement_banks" AS PERMISSIVE FOR SELECT TO public USING ((( SELECT role() AS role) = 'seller'::text));--> statement-breakpoint
CREATE POLICY "Allow all to read shipping companies" ON "shipping_companies" AS PERMISSIVE FOR SELECT TO public USING (true);--> statement-breakpoint
CREATE POLICY "Admin, Manager: bypass" ON "vn_address_mapping" AS PERMISSIVE FOR ALL TO "authenticated" USING ((( SELECT role() AS role) = ANY (ARRAY['admin'::text, 'manager'::text])));--> statement-breakpoint
CREATE POLICY "Enable delete for users based on user_id" ON "wishlist" AS PERMISSIVE FOR DELETE TO "authenticated" USING (((( SELECT auth.uid() AS uid) = customer_id) AND (( SELECT role() AS role) = 'customer'::text)));--> statement-breakpoint
CREATE POLICY "wishlist_insert_policy" ON "wishlist" AS PERMISSIVE FOR INSERT TO "authenticated";--> statement-breakpoint
CREATE POLICY "wishlist_select_policy" ON "wishlist" AS PERMISSIVE FOR SELECT TO "authenticated";