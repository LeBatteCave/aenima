alter table users add column if not exists last_timed_seconds integer;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'users_last_timed_seconds_check'
  ) then
    alter table users
      add constraint users_last_timed_seconds_check
      check (
        last_timed_seconds is null
        or (last_timed_seconds >= 60 and last_timed_seconds <= 46740)
      );
  end if;
end $$;

do $$
declare
  constraint_name text;
begin
  for constraint_name in
    select c.conname
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    where t.relname = 'meditation_sessions'
      and c.contype = 'c'
      and pg_get_constraintdef(c.oid) like '%duration_seconds%'
  loop
    execute format('alter table meditation_sessions drop constraint %I', constraint_name);
  end loop;
end $$;

alter table meditation_sessions
  add constraint meditation_sessions_duration_seconds_check
  check (duration_seconds > 0 and duration_seconds <= 46740);
