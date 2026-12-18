-- LumenOne baseline schema for Supabase CLI migrations.
-- This consolidates and repairs the original Drizzle migrations so every table,
-- enum, and foreign key can be created in dependency order on a fresh project.

do $$ begin
  create type "public"."pricing_type" as enum ('recurring', 'one_time');
exception when duplicate_object then null; end $$;

do $$ begin
  create type "public"."pricing_plan_interval" as enum ('year', 'month', 'week', 'day');
exception when duplicate_object then null; end $$;

do $$ begin
  create type "public"."subscription_status" as enum (
    'unpaid',
    'past_due',
    'incomplete_expired',
    'incomplete',
    'canceled',
    'active',
    'trialing'
  );
exception when duplicate_object then null; end $$;

create table if not exists "public"."users" (
  "id" uuid primary key not null,
  "full_name" text,
  "avatar_url" text,
  "billing_address" jsonb,
  "updated_at" timestamp with time zone,
  "payment_method" jsonb,
  "email" text
);

create table if not exists "public"."customers" (
  "id" uuid primary key not null,
  "stripe_customer_id" text
);

create table if not exists "public"."products" (
  "id" text primary key not null,
  "active" boolean,
  "name" text,
  "description" text,
  "image" text,
  "metadata" jsonb
);

create table if not exists "public"."prices" (
  "id" text primary key not null,
  "product_id" text,
  "active" boolean,
  "description" text,
  "unit_amount" bigint,
  "currency" text,
  "type" "public"."pricing_type",
  "interval" "public"."pricing_plan_interval",
  "interval_count" integer,
  "trial_period_days" integer,
  "metadata" jsonb
);

create table if not exists "public"."subscriptions" (
  "id" text primary key not null,
  "user_id" uuid not null,
  "status" "public"."subscription_status",
  "metadata" jsonb,
  "price_id" text,
  "quantity" integer,
  "cancel_at_period_end" boolean,
  "created" timestamp with time zone default now() not null,
  "current_period_start" timestamp with time zone default now() not null,
  "current_period_end" timestamp with time zone default now() not null,
  "ended_at" timestamp with time zone,
  "cancel_at" timestamp with time zone,
  "canceled_at" timestamp with time zone,
  "trial_start" timestamp with time zone,
  "trial_end" timestamp with time zone
);

create table if not exists "public"."workspaces" (
  "id" uuid primary key default gen_random_uuid() not null,
  "created_at" timestamp with time zone default now() not null,
  "workspace_owner" uuid not null,
  "title" text not null,
  "icon_id" text not null,
  "data" text,
  "in_trash" text,
  "logo" text,
  "banner_url" text
);

create table if not exists "public"."folders" (
  "id" uuid primary key default gen_random_uuid() not null,
  "created_at" timestamp with time zone default now() not null,
  "title" text not null,
  "icon_id" text not null,
  "data" text,
  "in_trash" text,
  "banner_url" text,
  "workspace_id" uuid not null
);

create table if not exists "public"."files" (
  "id" uuid primary key default gen_random_uuid() not null,
  "created_at" timestamp with time zone default now() not null,
  "title" text not null,
  "icon_id" text not null,
  "data" text,
  "in_trash" text,
  "banner_url" text,
  "workspace_id" uuid not null,
  "folder_id" uuid not null
);

create table if not exists "public"."collaborators" (
  "id" uuid primary key default gen_random_uuid() not null,
  "workspace_id" uuid not null,
  "created_at" timestamp with time zone default now() not null,
  "user_id" uuid not null
);

do $$ begin
  alter table "public"."prices"
    add constraint "prices_product_id_products_id_fk"
    foreign key ("product_id") references "public"."products"("id")
    on delete no action on update no action;
exception when duplicate_object then null; end $$;

do $$ begin
  alter table "public"."subscriptions"
    add constraint "subscriptions_price_id_prices_id_fk"
    foreign key ("price_id") references "public"."prices"("id")
    on delete no action on update no action;
exception when duplicate_object then null; end $$;

do $$ begin
  alter table "public"."folders"
    add constraint "folders_workspace_id_workspaces_id_fk"
    foreign key ("workspace_id") references "public"."workspaces"("id")
    on delete cascade on update no action;
exception when duplicate_object then null; end $$;

do $$ begin
  alter table "public"."files"
    add constraint "files_workspace_id_workspaces_id_fk"
    foreign key ("workspace_id") references "public"."workspaces"("id")
    on delete cascade on update no action;
exception when duplicate_object then null; end $$;

do $$ begin
  alter table "public"."files"
    add constraint "files_folder_id_folders_id_fk"
    foreign key ("folder_id") references "public"."folders"("id")
    on delete cascade on update no action;
exception when duplicate_object then null; end $$;

do $$ begin
  alter table "public"."collaborators"
    add constraint "collaborators_workspace_id_workspaces_id_fk"
    foreign key ("workspace_id") references "public"."workspaces"("id")
    on delete cascade on update no action;
exception when duplicate_object then null; end $$;

do $$ begin
  alter table "public"."collaborators"
    add constraint "collaborators_user_id_users_id_fk"
    foreign key ("user_id") references "public"."users"("id")
    on delete cascade on update no action;
exception when duplicate_object then null; end $$;
