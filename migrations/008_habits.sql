alter table users add column if not exists habit_board_ready boolean not null default false;

create table if not exists habit_rows (
  id uuid primary key,
  user_id uuid not null references users(id),
  habit_key text not null,
  position integer not null,
  created_at timestamptz not null default now()
);

create index if not exists habit_rows_user_idx
  on habit_rows (user_id, position);

create table if not exists habit_checks (
  user_id uuid not null references users(id),
  habit_key text not null,
  entry_date date not null,
  created_at timestamptz not null default now(),
  primary key (user_id, habit_key, entry_date)
);

create index if not exists habit_checks_user_date_idx
  on habit_checks (user_id, entry_date);
