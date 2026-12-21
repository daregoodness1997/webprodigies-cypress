-- Nested folders: a folder can belong to another folder in the same workspace.
-- Deleting a parent permanently cascades to its descendants via the FK.

alter table "public"."folders"
  add column if not exists "parent_folder_id" uuid
  references "public"."folders"("id") on delete cascade;

create index if not exists "folders_parent_folder_id_idx"
  on "public"."folders" ("parent_folder_id");
