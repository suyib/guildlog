-- v0.51.0: who can see your profile (private by default, guild, or anyone with the link) and its share link.
-- Run once in Supabase -> SQL Editor (or Neon -> SQL Editor). Safe to run again.
alter table public.site_users add column if not exists profile_visibility text not null default 'private';
alter table public.site_users drop constraint if exists site_users_profile_visibility_check;
alter table public.site_users add constraint site_users_profile_visibility_check check (profile_visibility in ('private', 'guild', 'public'));
alter table public.site_users add column if not exists profile_share uuid unique;
