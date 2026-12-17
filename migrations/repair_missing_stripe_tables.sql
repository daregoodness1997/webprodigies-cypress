-- Repair migration for missing Stripe/Supabase app tables.
-- Safe to run after partial 0000-0008 execution.

DO $$ BEGIN
  CREATE TYPE "pricing_type" AS ENUM ('recurring', 'one_time');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE "pricing_plan_interval" AS ENUM ('year', 'month', 'week', 'day');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE "subscription_status" AS ENUM (
    'unpaid',
    'past_due',
    'incomplete_expired',
    'incomplete',
    'canceled',
    'active',
    'trialing'
  );
EXCEPTION WHEN duplicate_object THEN null; END $$;

CREATE TABLE IF NOT EXISTS "users" (
  "id" uuid PRIMARY KEY NOT NULL,
  "full_name" text,
  "avatar_url" text,
  "billing_address" jsonb,
  "updated_at" timestamp with time zone,
  "payment_method" jsonb,
  "email" text
);

CREATE TABLE IF NOT EXISTS "customers" (
  "id" uuid PRIMARY KEY NOT NULL,
  "stripe_customer_id" text
);

CREATE TABLE IF NOT EXISTS "products" (
  "id" text PRIMARY KEY NOT NULL,
  "active" boolean,
  "name" text,
  "description" text,
  "image" text,
  "metadata" jsonb
);

CREATE TABLE IF NOT EXISTS "prices" (
  "id" text PRIMARY KEY NOT NULL,
  "product_id" text,
  "active" boolean,
  "description" text,
  "unit_amount" bigint,
  "currency" text,
  "type" "pricing_type",
  "interval" "pricing_plan_interval",
  "interval_count" integer,
  "trial_period_days" integer,
  "metadata" jsonb
);

DO $$ BEGIN
  ALTER TABLE "prices"
    ADD CONSTRAINT "prices_product_id_products_id_fk"
    FOREIGN KEY ("product_id") REFERENCES "products"("id")
    ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;

CREATE TABLE IF NOT EXISTS "subscriptions" (
  "id" text PRIMARY KEY NOT NULL,
  "user_id" uuid NOT NULL,
  "status" "subscription_status",
  "metadata" jsonb,
  "price_id" text,
  "quantity" integer,
  "cancel_at_period_end" boolean,
  "created" timestamp with time zone DEFAULT now() NOT NULL,
  "current_period_start" timestamp with time zone DEFAULT now() NOT NULL,
  "current_period_end" timestamp with time zone DEFAULT now() NOT NULL,
  "ended_at" timestamp with time zone DEFAULT now(),
  "cancel_at" timestamp with time zone DEFAULT now(),
  "canceled_at" timestamp with time zone DEFAULT now(),
  "trial_start" timestamp with time zone DEFAULT now(),
  "trial_end" timestamp with time zone DEFAULT now()
);

DO $$ BEGIN
  ALTER TABLE "subscriptions"
    ADD CONSTRAINT "subscriptions_price_id_prices_id_fk"
    FOREIGN KEY ("price_id") REFERENCES "prices"("id")
    ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;

CREATE TABLE IF NOT EXISTS "collaborators" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "workspace_id" uuid NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "user_id" uuid NOT NULL
);

DO $$ BEGIN
  ALTER TABLE "collaborators" ADD CONSTRAINT "collaborators_pkey" PRIMARY KEY ("id");
EXCEPTION
  WHEN duplicate_object THEN null;
  WHEN invalid_table_definition THEN null;
END $$;

DO $$ BEGIN
  ALTER TABLE "collaborators"
    ADD CONSTRAINT "collaborators_workspace_id_workspaces_id_fk"
    FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id")
    ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  ALTER TABLE "collaborators"
    ADD CONSTRAINT "collaborators_user_id_users_id_fk"
    FOREIGN KEY ("user_id") REFERENCES "users"("id")
    ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
