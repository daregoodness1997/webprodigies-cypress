-- LumenOne folder uploads, goals, and daily checklist tables.

create table if not exists "public"."folder_uploads" (
  "id" uuid primary key default gen_random_uuid() not null,
  "created_at" timestamp with time zone default now() not null,
  "workspace_id" uuid not null references "public"."workspaces"("id") on delete cascade,
  "folder_id" uuid not null references "public"."folders"("id") on delete cascade,
  "name" text not null,
  "storage_path" text not null,
  "bucket" text not null default 'file-attachments',
  "mime_type" text not null default 'application/octet-stream',
  "size" bigint not null default 0
);

create index if not exists "folder_uploads_folder_id_idx"
  on "public"."folder_uploads" ("folder_id");
create index if not exists "folder_uploads_workspace_id_idx"
  on "public"."folder_uploads" ("workspace_id");

create table if not exists "public"."goals" (
  "id" uuid primary key default gen_random_uuid() not null,
  "created_at" timestamp with time zone default now() not null,
  "workspace_id" uuid not null references "public"."workspaces"("id") on delete cascade,
  "title" text not null,
  "period" text not null default 'daily' check ("period" in ('daily', 'weekly', 'monthly')),
  "due_date" date not null,
  "completed" boolean not null default false,
  "completed_at" timestamp with time zone
);

create index if not exists "goals_workspace_id_idx"
  on "public"."goals" ("workspace_id");
create index if not exists "goals_workspace_period_idx"
  on "public"."goals" ("workspace_id", "period");

create table if not exists "public"."checklist_items" (
  "id" uuid primary key default gen_random_uuid() not null,
  "created_at" timestamp with time zone default now() not null,
  "workspace_id" uuid not null references "public"."workspaces"("id") on delete cascade,
  "title" text not null,
  "checklist_date" date not null,
  "completed" boolean not null default false,
  "completed_at" timestamp with time zone
);

create index if not exists "checklist_items_workspace_date_idx"
  on "public"."checklist_items" ("workspace_id", "checklist_date");

alter table "public"."folder_uploads" enable row level security;
alter table "public"."goals" enable row level security;
alter table "public"."checklist_items" enable row level security;

drop policy if exists "LumenOne workspace access folder_uploads" on "public"."folder_uploads";
create policy "LumenOne workspace access folder_uploads"
  on "public"."folder_uploads" for all
  to authenticated
  using (
    exists (
      select 1 from "public"."workspaces" w
      where w.id = folder_uploads.workspace_id
        and (
          w.workspace_owner = auth.uid()
          or exists (
            select 1 from "public"."collaborators" c
            where c.workspace_id = w.id and c.user_id = auth.uid()
          )
        )
    )
  )
  with check (
    exists (
      select 1 from "public"."workspaces" w
      where w.id = folder_uploads.workspace_id
        and (
          w.workspace_owner = auth.uid()
          or exists (
            select 1 from "public"."collaborators" c
            where c.workspace_id = w.id and c.user_id = auth.uid()
          )
        )
    )
  );

drop policy if exists "LumenOne workspace access goals" on "public"."goals";
create policy "LumenOne workspace access goals"
  on "public"."goals" for all
  to authenticated
  using (
    exists (
      select 1 from "public"."workspaces" w
      where w.id = goals.workspace_id
        and (
          w.workspace_owner = auth.uid()
          or exists (
            select 1 from "public"."collaborators" c
            where c.workspace_id = w.id and c.user_id = auth.uid()
          )
        )
    )
  )
  with check (
    exists (
      select 1 from "public"."workspaces" w
      where w.id = goals.workspace_id
        and (
          w.workspace_owner = auth.uid()
          or exists (
            select 1 from "public"."collaborators" c
            where c.workspace_id = w.id and c.user_id = auth.uid()
          )
        )
    )
  );

drop policy if exists "LumenOne workspace access checklist_items" on "public"."checklist_items";
create policy "LumenOne workspace access checklist_items"
  on "public"."checklist_items" for all
  to authenticated
  using (
    exists (
      select 1 from "public"."workspaces" w
      where w.id = checklist_items.workspace_id
        and (
          w.workspace_owner = auth.uid()
          or exists (
            select 1 from "public"."collaborators" c
            where c.workspace_id = w.id and c.user_id = auth.uid()
          )
        )
    )
  )
  with check (
    exists (
      select 1 from "public"."workspaces" w
      where w.id = checklist_items.workspace_id
        and (
          w.workspace_owner = auth.uid()
          or exists (
            select 1 from "public"."collaborators" c
            where c.workspace_id = w.id and c.user_id = auth.uid()
          )
        )
    )
  );

grant select, insert, update, delete on "public"."folder_uploads" to authenticated;
grant select, insert, update, delete on "public"."goals" to authenticated;
grant select, insert, update, delete on "public"."checklist_items" to authenticated;
