create table if not exists quotes (
  id uuid primary key,
  text text not null,
  author text,
  created_at timestamptz not null default now()
);

update users
set username = 'Le Batte Cave',
    display_name = 'Le Batte Cave'
where is_owner = true
  and lower(username) = 'planificologue';
