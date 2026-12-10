-- Clear every raid and log for testing: Past raids, stored fights, saved analyses, raids from
-- /raidstart, benchmarks and trends (kill_stats), and learned item names, from every Warcraft Logs
-- site. Keeps people and their ranks, notes and profile settings, claimed characters, reminders,
-- guild details and bug reports. Run it again before the guild's first real raid so test logs
-- don't end up in anyone's history.
-- Run in Supabase -> SQL Editor (and the same in Neon -> SQL Editor for the Undercity copy).
-- Safe to run more than once. It can't be undone.

begin;

-- Logs and everything worked out from them
delete from public.analyses;
delete from public.bot_raids;
delete from public.guild_raids;
delete from public.fight_packs;
delete from public.kill_stats;
delete from public.item_names;

-- Goals stay, but any reached with test logs open again (so the real raid can reach them)
update public.player_goals set achieved_at = null, achieved_parse = null, achieved_code = null where achieved_at is not null;

-- Optional, uncomment to clear these too:
-- delete from public.player_goals;   -- everyone's goals
-- delete from public.bot_claims;     -- claimed characters (raiders /claim again)

commit;

-- What's left, for a quick check (the first six should be 0)
select 'analyses' as table_name, count(*) from public.analyses
union all select 'bot_raids', count(*) from public.bot_raids
union all select 'guild_raids', count(*) from public.guild_raids
union all select 'fight_packs', count(*) from public.fight_packs
union all select 'kill_stats', count(*) from public.kill_stats
union all select 'item_names', count(*) from public.item_names
union all select 'player_goals', count(*) from public.player_goals
union all select 'bot_claims', count(*) from public.bot_claims
union all select 'site_users', count(*) from public.site_users;
