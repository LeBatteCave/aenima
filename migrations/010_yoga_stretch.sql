alter table workouts add column if not exists kind text not null default 'training';
alter table interval_workouts add column if not exists kind text not null default 'training';
alter table users add column if not exists last_yoga_interval_workout_id uuid;
alter table users add column if not exists last_yoga_interval_settings jsonb;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'workouts_kind_check'
  ) then
    alter table workouts
      add constraint workouts_kind_check
      check (kind in ('training', 'yoga'));
  end if;
  if not exists (
    select 1 from pg_constraint where conname = 'interval_workouts_kind_check'
  ) then
    alter table interval_workouts
      add constraint interval_workouts_kind_check
      check (kind in ('training', 'yoga'));
  end if;
end $$;

drop index if exists workouts_one_active_idx;
create unique index if not exists workouts_one_active_idx
  on workouts (user_id, kind)
  where ended_at is null;

create index if not exists workouts_user_kind_ended_idx
  on workouts (user_id, kind, ended_at desc);

create index if not exists interval_workouts_user_kind_idx
  on interval_workouts (user_id, kind, updated_at desc);
