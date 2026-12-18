-- LumenOne item links, mind map, and reference manager tables.

create table if not exists "public"."reference_items" (
  "id" uuid primary key default gen_random_uuid() not null,
  "created_at" timestamp with time zone default now() not null,
  "workspace_id" uuid not null references "public"."workspaces"("id") on delete cascade,
  "title" text not null,
  "authors" text,
  "year" text,
  "url" text,
  "doi" text,
  "notes" text
);

create index if not exists "reference_items_workspace_id_idx"
  on "public"."reference_items" ("workspace_id");

create table if not exists "public"."item_links" (
  "id" uuid primary key default gen_random_uuid() not null,
  "created_at" timestamp with time zone default now() not null,
  "workspace_id" uuid not null references "public"."workspaces"("id") on delete cascade,
  "source_type" text not null check ("source_type" in ('file', 'folder', 'reference')),
  "source_id" uuid not null,
  "target_type" text not null check ("target_type" in ('file', 'folder', 'reference')),
  "target_id" uuid not null,
  "label" text
);

create index if not exists "item_links_workspace_id_idx"
  on "public"."item_links" ("workspace_id");
create unique index if not exists "item_links_pair_idx"
  on "public"."item_links" ("workspace_id", "source_type", "source_id", "target_type", "target_id");

alter table "public"."reference_items" enable row level security;
alter table "public"."item_links" enable row level security;

drop policy if exists "LumenOne workspace access reference_items" on "public"."reference_items";
create policy "LumenOne workspace access reference_items"
  on "public"."reference_items" for all
  to authenticated
  using (
    exists (
      select 1 from "public"."workspaces" w
      where w.id = reference_items.workspace_id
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
      where w.id = reference_items.workspace_id
        and (
          w.workspace_owner = auth.uid()
          or exists (
            select 1 from "public"."collaborators" c
            where c.workspace_id = w.id and c.user_id = auth.uid()
          )
        )
    )
  );

drop policy if exists "LumenOne workspace access item_links" on "public"."item_links";
create policy "LumenOne workspace access item_links"
  on "public"."item_links" for all
  to authenticated
  using (
    exists (
      select 1 from "public"."workspaces" w
      where w.id = item_links.workspace_id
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
      where w.id = item_links.workspace_id
        and (
          w.workspace_owner = auth.uid()
          or exists (
            select 1 from "public"."collaborators" c
            where c.workspace_id = w.id and c.user_id = auth.uid()
          )
        )
    )
  );

grant select, insert, update, delete on "public"."reference_items" to authenticated;
grant select, insert, update, delete on "public"."item_links" to authenticated;
