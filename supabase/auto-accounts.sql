-- Accounts without signup (2026-12-20): a visitor who starts a ranked game gets an anonymous Supabase account, and Google
-- sign-in creates accounts without a chosen username. Both need a username at once (profiles.username is NOT NULL), so
-- the trigger gives them a placeholder like player_482913 and marks it as not chosen. The first real name may be picked
-- right away (no 30-day cooldown); after that the cooldown applies as before.

alter table public.profiles add column if not exists name_chosen boolean not null default true;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  wanted text := new.raw_user_meta_data->>'username';
  candidate text;
begin
  if wanted is not null and wanted <> '' then
    insert into public.profiles (id, username) values (new.id, wanted);
    return new;
  end if;
  loop
    candidate := 'player_' || lpad((floor(random() * 1000000))::int::text, 6, '0');
    exit when not exists (select 1 from public.profiles where username = candidate);
  end loop;
  insert into public.profiles (id, username, name_chosen) values (new.id, candidate, false);
  return new;
end;
$$;

create or replace function public.enforce_username_cooldown()
returns trigger
language plpgsql
security definer
as $$
begin
  -- once a name was chosen it stays chosen (nobody can switch the flag back to skip the cooldown)
  if old.name_chosen then
    new.name_chosen := true;
  end if;
  if new.username <> old.username then
    if old.name_chosen and old.username_changed_at > now() - interval '30 days' then
      raise exception 'Username can only be changed once every 30 days.';
    end if;
    new.username_changed_at := now();
    new.name_chosen := true;
  elsif not old.name_chosen then
    new.name_chosen := false; -- the flag only turns true together with a real name
  end if;
  return new;
end;
$$;
