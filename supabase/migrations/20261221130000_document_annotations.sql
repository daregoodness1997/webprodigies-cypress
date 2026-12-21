-- Highlights and notes saved against uploaded documents in the reader.

create table if not exists "public"."document_annotations" (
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
);

create index if not exists "document_annotations_upload_id_idx"
  on "public"."document_annotations" ("upload_id");
create index if not exists "document_annotations_workspace_id_idx"
  on "public"."document_annotations" ("workspace_id");
