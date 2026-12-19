-- 2026-12-19: streak freezes removed (the monthly ELO ranking replaced them). A bad ranked result now ends the streak at once:
-- no 24h "save it with a freeze" window, no freezes earned for perfect days. Table streak_freezes stays (unused) so nothing breaks.

-- 1. Open pending breaks from the freeze era: the streak is gone now.
update streak_state
set current_streak = 0, perfect_count = 0, pending_break_date = null, pending_break_at = null
where pending_break_at is not null;

-- 2. bump_streak without the save window and without banking freezes.
create or replace function bump_streak(
  p_user_id uuid,
  p_game text,
  p_challenge_date date,
  p_band text, -- 'break' | 'hold' | 'increase'
  p_perfect boolean
)
returns void as $$
declare
  st streak_state;
  gap_days integer;
begin
  insert into streak_state (user_id, game) values (p_user_id, p_game)
  on conflict (user_id, game) do nothing;

  select * into st from streak_state where user_id = p_user_id and game = p_game for update;

  gap_days := case when st.last_counted_date is null then 0
                    else p_challenge_date - st.last_counted_date - 1 end;
  if gap_days > 0 or st.pending_break_at is not null then
    -- a skipped day (or an old pending break) already ended the streak
    st.current_streak := 0;
    st.perfect_count := 0;
  end if;

  if p_band = 'break' then
    update streak_state
    set current_streak = 0,
        perfect_count = 0,
        last_counted_date = p_challenge_date,
        pending_break_date = null,
        pending_break_at = null
    where user_id = p_user_id and game = p_game;
  elsif p_band = 'hold' then
    update streak_state
    set current_streak = st.current_streak,
        perfect_count = st.perfect_count,
        last_counted_date = p_challenge_date,
        pending_break_date = null,
        pending_break_at = null
    where user_id = p_user_id and game = p_game;
  else -- increase
    update streak_state
    set current_streak = st.current_streak + 1,
        longest_streak = greatest(st.longest_streak, st.current_streak + 1),
        perfect_count = st.perfect_count + (case when p_perfect then 1 else 0 end),
        last_counted_date = p_challenge_date,
        pending_break_date = null,
        pending_break_at = null
    where user_id = p_user_id and game = p_game;
  end if;
end;
$$ language plpgsql security definer set search_path = public;

-- 3. Nobody can spend freezes any more.
revoke execute on function spend_freeze(text) from authenticated;
