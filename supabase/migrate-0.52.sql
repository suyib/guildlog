-- v0.52.0: goals for deaths and active time as well as parses, your main character, and goal DMs on or off.
-- Run once in Supabase -> SQL Editor (or Neon -> SQL Editor). Safe to run again.
alter table public.player_goals add column if not exists kind text not null default 'parse';
alter table public.player_goals drop constraint if exists player_goals_kind_check;
alter table public.player_goals add constraint player_goals_kind_check check (kind in ('parse', 'deaths', 'active'));
-- Deaths goals can be 0 ("no deaths"), so targets now run 0 to 100
alter table public.player_goals drop constraint if exists player_goals_target_check;
alter table public.player_goals add constraint player_goals_target_check check (target between 0 and 100);
alter table public.site_users add column if not exists main_character text;
alter table public.site_users add column if not exists goal_dms boolean not null default true;
