alter table users add column if not exists weight_unit text not null default 'lb';

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'users_weight_unit_check'
  ) then
    alter table users
      add constraint users_weight_unit_check
      check (weight_unit in ('lb', 'kg'));
  end if;
end $$;

create table if not exists workouts (
  id uuid primary key,
  user_id uuid not null references users(id),
  started_at timestamptz not null,
  ended_at timestamptz,
  duration_seconds integer,
  created_at timestamptz not null default now(),
  check (
    (ended_at is null and duration_seconds is null)
    or (ended_at is not null and duration_seconds is not null and duration_seconds > 0)
  )
);

create unique index if not exists workouts_one_active_idx
  on workouts (user_id)
  where ended_at is null;

create index if not exists workouts_user_ended_idx
  on workouts (user_id, ended_at desc);

create table if not exists workout_exercises (
  id uuid primary key,
  workout_id uuid not null references workouts(id) on delete cascade,
  user_id uuid not null references users(id),
  name text not null,
  sets integer not null check (sets > 0 and sets <= 100),
  reps integer not null check (reps > 0 and reps <= 1000),
  weight_kg numeric(8, 3) not null check (weight_kg >= 0 and weight_kg <= 1000),
  position integer not null,
  created_at timestamptz not null default now()
);

create index if not exists workout_exercises_workout_idx
  on workout_exercises (workout_id, position);

create index if not exists workout_exercises_user_name_idx
  on workout_exercises (user_id, name);

create table if not exists weight_entries (
  id uuid primary key,
  user_id uuid not null references users(id),
  entry_date date not null,
  weight_kg numeric(8, 3) not null check (weight_kg > 0 and weight_kg <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, entry_date)
);

create index if not exists weight_entries_user_date_idx
  on weight_entries (user_id, entry_date desc);
