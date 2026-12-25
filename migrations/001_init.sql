create table if not exists users (
  id uuid primary key,
  username text not null,
  display_name text not null,
  password_hash text not null,
  is_owner boolean not null default false,
  created_at timestamptz not null default now()
);

create unique index if not exists users_username_lower_idx
  on users (lower(username));

create unique index if not exists users_one_owner_idx
  on users (is_owner)
  where is_owner = true;

create table if not exists app_settings (
  key text primary key,
  value text not null
);

create table if not exists auth_sessions (
  id uuid primary key,
  user_id uuid not null references users(id),
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz
);

create index if not exists auth_sessions_user_id_idx
  on auth_sessions (user_id);

create index if not exists auth_sessions_active_idx
  on auth_sessions (expires_at)
  where revoked_at is null;

create table if not exists meditation_sessions (
  id uuid primary key,
  user_id uuid not null references users(id),
  duration_seconds integer not null check (duration_seconds > 0 and duration_seconds <= 43200),
  completed_at timestamptz not null,
  note text,
  created_at timestamptz not null default now()
);

create index if not exists meditation_sessions_user_completed_idx
  on meditation_sessions (user_id, completed_at desc);

create table if not exists auth_attempts (
  key text primary key,
  fail_count integer not null default 0,
  window_started_at timestamptz not null default now(),
  locked_until timestamptz
);
