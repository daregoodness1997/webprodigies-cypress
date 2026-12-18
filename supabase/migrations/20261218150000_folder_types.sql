-- Typed folders: a folder declares what its files represent so new notes can
-- start from a matching BlockNote template.

alter table "public"."folders"
  add column if not exists "folder_type" text not null default 'general';

-- Existing literature folders created before folder types are migrated in place.
update "public"."folders"
  set "folder_type" = 'literature'
  where "folder_type" = 'general'
    and "title" ~* 'literature\s*(review|view)';
