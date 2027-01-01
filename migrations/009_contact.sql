create table if not exists contact_messages (
  id uuid primary key,
  user_id uuid not null references users(id),
  username text not null,
  kind text not null,
  stars integer,
  body text not null,
  created_at timestamptz not null default now(),
  check (kind in ('suggestion', 'review')),
  check (
    (kind = 'suggestion' and stars is null)
    or (kind = 'review' and stars between 1 and 5)
  )
);

create index if not exists contact_messages_created_idx
  on contact_messages (created_at desc);
