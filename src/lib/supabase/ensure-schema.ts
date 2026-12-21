import { getRawSqlClient } from './db';

// Keeps new installs working even before `supabase db push` is run. The same
// statements live in the supabase/migrations files.
const statements = [
  `alter table "public"."folders" add column if not exists "folder_type" text not null default 'general'`,
  `update "public"."folders"
    set "folder_type" = 'literature'
    where "folder_type" = 'general' and "title" ~* 'literature\\s*(review|view)'`,
  `alter table "public"."folders" add column if not exists "parent_folder_id" uuid references "public"."folders"("id") on delete cascade`,
  `create index if not exists "folders_parent_folder_id_idx"
    on "public"."folders" ("parent_folder_id")`,
  `create table if not exists "public"."folder_uploads" (
    "id" uuid primary key default gen_random_uuid() not null,
    "created_at" timestamp with time zone default now() not null,
    "workspace_id" uuid not null references "public"."workspaces"("id") on delete cascade,
    "folder_id" uuid not null references "public"."folders"("id") on delete cascade,
    "name" text not null,
    "storage_path" text not null,
    "bucket" text not null default 'file-attachments',
    "mime_type" text not null default 'application/octet-stream',
    "size" bigint not null default 0
  )`,
  `create index if not exists "folder_uploads_folder_id_idx"
    on "public"."folder_uploads" ("folder_id")`,
  `create index if not exists "folder_uploads_workspace_id_idx"
    on "public"."folder_uploads" ("workspace_id")`,
  `create table if not exists "public"."document_annotations" (
    "id" uuid primary key default gen_random_uuid() not null,
    "created_at" timestamp with time zone default now() not null,
    "updated_at" timestamp with time zone default now() not null,
    "workspace_id" uuid not null references "public"."workspaces"("id") on delete cascade,
    "upload_id" uuid not null references "public"."folder_uploads"("id") on delete cascade,
    "kind" text not null default 'highlight' check ("kind" in ('highlight', 'note')),
    "color" text not null default 'yellow',
    "page" integer,
    "quote" text,
    "body" text,
    "anchor" jsonb
  )`,
  `create index if not exists "document_annotations_upload_id_idx"
    on "public"."document_annotations" ("upload_id")`,
  `create index if not exists "document_annotations_workspace_id_idx"
    on "public"."document_annotations" ("workspace_id")`,
  `create table if not exists "public"."reading_progress" (
    "upload_id" uuid not null references "public"."folder_uploads"("id") on delete cascade,
    "user_id" uuid not null,
    "position" jsonb not null,
    "updated_at" timestamp with time zone default now() not null,
    primary key ("upload_id", "user_id")
  )`,
  `create table if not exists "public"."goals" (
    "id" uuid primary key default gen_random_uuid() not null,
    "created_at" timestamp with time zone default now() not null,
    "workspace_id" uuid not null references "public"."workspaces"("id") on delete cascade,
    "title" text not null,
    "period" text not null default 'daily' check ("period" in ('daily', 'weekly', 'monthly', 'overall')),
    "due_date" date,
    "completed" boolean not null default false,
    "completed_at" timestamp with time zone
  )`,
  `alter table "public"."goals" alter column "due_date" drop not null`,
  `alter table "public"."goals" drop constraint if exists "goals_period_check"`,
  `alter table "public"."goals"
    add constraint "goals_period_check"
    check ("period" in ('daily', 'weekly', 'monthly', 'overall'))`,
  `create index if not exists "goals_workspace_id_idx"
    on "public"."goals" ("workspace_id")`,
  `create index if not exists "goals_workspace_period_idx"
    on "public"."goals" ("workspace_id", "period")`,
  `create table if not exists "public"."checklist_items" (
    "id" uuid primary key default gen_random_uuid() not null,
    "created_at" timestamp with time zone default now() not null,
    "workspace_id" uuid not null references "public"."workspaces"("id") on delete cascade,
    "title" text not null,
    "checklist_date" date not null,
    "completed" boolean not null default false,
    "completed_at" timestamp with time zone
  )`,
  `create index if not exists "checklist_items_workspace_date_idx"
    on "public"."checklist_items" ("workspace_id", "checklist_date")`,
  `create table if not exists "public"."day_themes" (
    "id" uuid primary key default gen_random_uuid() not null,
    "created_at" timestamp with time zone default now() not null,
    "updated_at" timestamp with time zone default now() not null,
    "workspace_id" uuid not null references "public"."workspaces"("id") on delete cascade,
    "weekday" integer not null check ("weekday" >= 0 and "weekday" <= 6),
    "theme" text not null default '',
    "focus" text
  )`,
  `create unique index if not exists "day_themes_workspace_weekday_idx"
    on "public"."day_themes" ("workspace_id", "weekday")`,
  `create table if not exists "public"."reference_items" (
    "id" uuid primary key default gen_random_uuid() not null,
    "created_at" timestamp with time zone default now() not null,
    "workspace_id" uuid not null references "public"."workspaces"("id") on delete cascade,
    "title" text not null,
    "authors" text,
    "year" text,
    "url" text,
    "doi" text,
    "notes" text,
    "research_area" text,
    "methodology" text,
    "key_findings" text,
    "limitations" text,
    "relevance" text,
    "status" text not null default 'to_read'
  )`,
  `alter table "public"."reference_items" add column if not exists "research_area" text`,
  `alter table "public"."reference_items" add column if not exists "methodology" text`,
  `alter table "public"."reference_items" add column if not exists "key_findings" text`,
  `alter table "public"."reference_items" add column if not exists "limitations" text`,
  `alter table "public"."reference_items" add column if not exists "relevance" text`,
  `alter table "public"."reference_items" add column if not exists "status" text not null default 'to_read'`,
  `create index if not exists "reference_items_workspace_id_idx"
    on "public"."reference_items" ("workspace_id")`,
  `create table if not exists "public"."item_links" (
    "id" uuid primary key default gen_random_uuid() not null,
    "created_at" timestamp with time zone default now() not null,
    "workspace_id" uuid not null references "public"."workspaces"("id") on delete cascade,
    "source_type" text not null check ("source_type" in ('file', 'folder', 'reference')),
    "source_id" uuid not null,
    "target_type" text not null check ("target_type" in ('file', 'folder', 'reference')),
    "target_id" uuid not null,
    "label" text
  )`,
  `create index if not exists "item_links_workspace_id_idx"
    on "public"."item_links" ("workspace_id")`,
  `create unique index if not exists "item_links_pair_idx"
    on "public"."item_links" ("workspace_id", "source_type", "source_id", "target_type", "target_id")`,
];

const requiredTables = [
  'folder_uploads',
  'document_annotations',
  'reading_progress',
  'goals',
  'checklist_items',
  'day_themes',
  'reference_items',
  'item_links',
];

let schemaPromise: Promise<void> | null = null;

const countExistingTables = async (client: ReturnType<typeof getRawSqlClient>) => {
  const rows = await client<{ n: number }[]>`
    select count(*)::int as n
    from information_schema.tables
    where table_schema = 'public'
      and table_name in (
        'folder_uploads',
        'document_annotations',
        'reading_progress',
        'goals',
        'checklist_items',
        'day_themes',
        'reference_items',
        'item_links'
      )
  `;
  return rows[0]?.n ?? 0;
};

const hasFolderColumns = async (
  client: ReturnType<typeof getRawSqlClient>
) => {
  const rows = await client<{ n: number }[]>`
    select count(*)::int as n
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'folders'
      and column_name in ('folder_type', 'parent_folder_id')
  `;
  return (rows[0]?.n ?? 0) >= 2;
};

const hasOverallGoalSupport = async (
  client: ReturnType<typeof getRawSqlClient>
) => {
  const rows = await client<
    { period_constraint: number; due_nullable: string | null }[]
  >`
    select
      (
        select count(*)::int
        from pg_constraint
        where conrelid = 'public.goals'::regclass
          and contype = 'c'
          and pg_get_constraintdef(oid) like '%overall%'
      ) as period_constraint,
      (
        select is_nullable
        from information_schema.columns
        where table_schema = 'public'
          and table_name = 'goals'
          and column_name = 'due_date'
      ) as due_nullable
  `;
  return (
    (rows[0]?.period_constraint ?? 0) > 0 &&
    rows[0]?.due_nullable === 'YES'
  );
};

export const ensureAppSchema = async () => {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      const client = getRawSqlClient();

      // Fast path: never run DDL on a normal request once the tables exist.
      // Re-running CREATE TABLE/INDEX on every serverless cold start caused
      // cross-lambda lock contention and Postgres statement timeouts.
      if (
        (await countExistingTables(client)) === requiredTables.length &&
        (await hasFolderColumns(client)) &&
        (await hasOverallGoalSupport(client))
      ) {
        return;
      }

      // Serialize DDL across concurrent cold starts and cap how long it can
      // wait, so a migration can never queue up every query on the database.
      await client.begin(async (tx) => {
        await tx`select pg_advisory_xact_lock(hashtext('lumenone_app_schema'))`;
        await tx`set local statement_timeout = '15s'`;
        if (
          (await countExistingTables(tx as any)) === requiredTables.length &&
          (await hasFolderColumns(tx as any)) &&
          (await hasOverallGoalSupport(tx as any))
        ) {
          return;
        }
        for (const statement of statements) {
          await tx.unsafe(statement);
        }
      });
    })().catch((error) => {
      schemaPromise = null;
      throw error;
    });
  }

  return schemaPromise;
};
