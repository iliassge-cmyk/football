-- TopBin ELO ranking. Paste into the Supabase SQL Editor and press "Run". Safe to run more than once; deletes nothing.
-- Everybody starts at 400. Each ranked daily challenge adds or takes points. The monthly table starts again on the 1st,
-- the all-time table never resets. The point rules are the same as in src/lib/elo.js.

-- Results of the two new daily games (Triple Challenge: 0-9 points, Guess the Player: 0-12 points)
create table if not exists challenge_results (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references profiles(id) on delete cascade,
  game           text not null check (game in ('triple_challenge', 'guess_the_player')),
  challenge_date date not null,
  score          integer not null check (score >= 0 and score <= case when game = 'triple_challenge' then 9 else 12 end),
  created_at     timestamptz not null default now(),
  unique (user_id, game, challenge_date)
);

alter table challenge_results enable row level security;

drop policy if exists "challenge_results_select_public" on challenge_results;
create policy "challenge_results_select_public" on challenge_results
  for select using (true);

-- only your own result, only for today's challenge (German time), once (unique above), never changed afterwards
drop policy if exists "challenge_results_insert_own_today" on challenge_results;
create policy "challenge_results_insert_own_today" on challenge_results
  for insert with check (auth.uid() = user_id and challenge_date = (timezone('Europe/Berlin', now()))::date);

grant select on challenge_results to anon, authenticated;
grant insert on challenge_results to authenticated;

-- Every ranked result with the points it is worth
create or replace view elo_events with (security_invoker = true) as
  select user_id, 'daily_top10'::text as game, challenge_date,
         (case when completed then 50 - 5 * (3 - lives_remaining) else found_count * 8 - 30 end)::integer as delta
    from daily_attempts where user_id is not null and is_ranked
  union all
  select user_id, 'minefield', challenge_date,
         (case when completed then 50 - 10 * bombs_hit else safe_found * 5 - 30 end)::integer
    from minefield_attempts where user_id is not null and is_ranked
  union all
  select user_id, game, challenge_date,
         (round(score * 80.0 / (case when game = 'triple_challenge' then 9 else 12 end)) - 30)::integer
    from challenge_results;

create or replace view elo_monthly with (security_invoker = true) as
  select date_trunc('month', e.challenge_date)::date as month, e.user_id, p.username,
         greatest(0, 400 + sum(e.delta))::integer as rating, count(*)::integer as games
    from elo_events e join profiles p on p.id = e.user_id
   group by 1, e.user_id, p.username;

create or replace view elo_alltime with (security_invoker = true) as
  select e.user_id, p.username, greatest(0, 400 + sum(e.delta))::integer as rating, count(*)::integer as games
    from elo_events e join profiles p on p.id = e.user_id
   group by e.user_id, p.username;

grant select on elo_events, elo_monthly, elo_alltime to anon, authenticated;
