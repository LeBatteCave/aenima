alter table users add column if not exists language text;

alter table users
  add constraint users_language_check
  check (language is null or language in ('en', 'fr'));
