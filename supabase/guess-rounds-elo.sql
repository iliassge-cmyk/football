-- 2026-12-20: Guess the Player ELO per player. The earlier you know a player, the more ELO; a solved player is never a minus.
-- Points of a round (4 = first try ... 1 = last hint, 0 = not solved) -> ELO: 4 = +17, 3 = +12, 2 = +7, 1 = +3, 0 = -8.
-- Same rules as GUESS_ROUND_ELO in src/lib/elo.js. Older results without rounds keep the old formula.

alter table challenge_results add column if not exists rounds smallint[];

alter table challenge_results drop constraint if exists challenge_results_rounds_check;
alter table challenge_results add constraint challenge_results_rounds_check check (
  rounds is null or (
    game = 'guess_the_player' and cardinality(rounds) = 3
    and 0 <= all (rounds) and 4 >= all (rounds)
    and rounds[1] + rounds[2] + rounds[3] = score
  )
);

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
         (case
            when rounds is not null then
              (select sum(case p when 4 then 17 when 3 then 12 when 2 then 7 when 1 then 3 else -8 end) from unnest(rounds) p)
            else round(score * 80.0 / (case when game = 'triple_challenge' then 9 else 12 end)) - 30
          end)::integer
    from challenge_results;
