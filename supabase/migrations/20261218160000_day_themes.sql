-- Per-weekday themes for the workspace calendar (0 = Sunday … 6 = Saturday).

create table if not exists "public"."day_themes" (
  "id" uuid primary key default gen_random_uuid() not null,
  "created_at" timestamp with time zone default now() not null,
  "updated_at" timestamp with time zone default now() not null,
  "workspace_id" uuid not null references "public"."workspaces"("id") on delete cascade,
  "weekday" integer not null check ("weekday" >= 0 and "weekday" <= 6),
  "theme" text not null default '',
  "focus" text
);

create unique index if not exists "day_themes_workspace_weekday_idx"
  on "public"."day_themes" ("workspace_id", "weekday");

alter table "public"."day_themes" enable row level security;

drop policy if exists "LumenOne workspace access day_themes" on "public"."day_themes";
create policy "LumenOne workspace access day_themes"
  on "public"."day_themes" for all
  to authenticated
  using (
    exists (
      select 1 from "public"."workspaces" w
      where w.id = day_themes.workspace_id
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
      where w.id = day_themes.workspace_id
        and (
          w.workspace_owner = auth.uid()
          or exists (
            select 1 from "public"."collaborators" c
            where c.workspace_id = w.id and c.user_id = auth.uid()
          )
        )
    )
  );

grant select, insert, update, delete on "public"."day_themes" to authenticated;
