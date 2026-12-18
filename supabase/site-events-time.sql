-- 2026-12-18: time spent per page, cookieless (src/lib/track.js sends event 'time' with the visible seconds on a path; no id, nothing stored on the device).
alter table public.site_events add column if not exists seconds integer check (seconds between 1 and 3600);
alter table public.site_events drop constraint if exists site_events_event_check;
alter table public.site_events add constraint site_events_event_check check (event in ('visit', 'play', 'share', 'time'));

-- Average visible time per page over the last 30 days. Dated archive pages are grouped (/game/daily-top10/2026-10-01 -> /game/daily-top10/:date).
create or replace view public.site_time with (security_invoker = true) as
select regexp_replace(path, '/\d{4}-\d{2}-\d{2}$', '/:date') as page,
       count(*) as views,
       round(avg(seconds))::int as avg_seconds,
       percentile_cont(0.5) within group (order by seconds)::int as median_seconds
from public.site_events
where event = 'time' and created_at > now() - interval '30 days'
group by 1
order by views desc;

-- Views only for the dashboard owner, as before for site_funnel.
revoke all on public.site_time from anon, authenticated;
