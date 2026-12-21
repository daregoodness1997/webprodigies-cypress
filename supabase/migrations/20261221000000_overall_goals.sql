-- Allow long-term "overall" goals with an optional due date.

alter table "public"."goals" alter column "due_date" drop not null;

alter table "public"."goals" drop constraint if exists "goals_period_check";
alter table "public"."goals"
  add constraint "goals_period_check"
  check ("period" in ('daily', 'weekly', 'monthly', 'overall'));
