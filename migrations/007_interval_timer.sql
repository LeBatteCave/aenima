alter table users add column if not exists last_interval_workout_id uuid;
alter table users add column if not exists last_interval_settings jsonb;

alter table workouts add column if not exists name text;

create table if not exists interval_workouts (
  id uuid primary key,
  user_id uuid not null references users(id),
  name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists interval_workouts_user_idx
  on interval_workouts (user_id, updated_at desc);

create table if not exists interval_blocks (
  id uuid primary key,
  workout_id uuid not null references interval_workouts(id) on delete cascade,
  user_id uuid not null references users(id),
  name text,
  effort_seconds integer not null check (effort_seconds >= 1 and effort_seconds <= 3599),
  pause_seconds integer not null check (pause_seconds >= 0 and pause_seconds <= 3599),
  repetitions integer not null check (repetitions >= 1 and repetitions <= 99),
  position integer not null,
  created_at timestamptz not null default now()
);

create index if not exists interval_blocks_workout_idx
  on interval_blocks (workout_id, position);
