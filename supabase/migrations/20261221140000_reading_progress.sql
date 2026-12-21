-- Per-user "continue reading" position for uploaded documents.

create table if not exists "public"."reading_progress" (
  "upload_id" uuid not null references "public"."folder_uploads"("id") on delete cascade,
  "user_id" uuid not null,
  "position" jsonb not null,
  "updated_at" timestamp with time zone default now() not null,
  primary key ("upload_id", "user_id")
);
