// Release notes shown on the Changelog page (newest first). Add an entry with every version bump.

export interface Release {
  version: string;
  /** YYYY-MM-DD */
  date: string;
  changes: string[];
}

export const CHANGELOG: Release[] = [
  {
    version: '0.65.0',
    date: '2026-12-30',
    changes: [
      'Damage breakdown: comparing with someone of your class now shows ability by ability side by side: damage per second, casts (and per minute), damage per hit and crit for each of you, with the difference, biggest first.',
      'New \u201cBefore reading too much into it\u201d box on comparisons: fight length, boss armor, set bonuses and talents, raid buffs, pets, gear and weapons, small numbers of casts, and that it\u2019s one fight each.',
      'Comparing different bosses: the other log now picks the same boss\u2019s kill when it can, other bosses are marked in the list, and there\u2019s a warning if you pick one anyway.',
      'Fixed: time without attacking counted Auto Shot and melee swings as doing nothing, so a hunter shooting between specials showed as idle (\u201c98s with no casts\u201d). It now counts only time with no casts and no auto attacks, and gives it as a share of each fight.',
      'Ability points now say casts a minute and damage per hit for both of you, and which made the difference; AoE points have advice for Volley, Explosive Trap, Multi-Shot and Goblin Sapper Charge. Procs and talents are no longer \u201cbuffs to keep up\u201d, set bonuses aren\u2019t listed as things to bring, Greater Blessing of Kings counts as Blessing of Kings, and nothing is said twice.',
    ],
  },
  {
    version: '0.64.0',
    date: '2026-12-30',
    changes: [
      'Enchants: What to work on now points out stronger versions of your enchants (\u201chands: your +7 Agility against Fem Cent\u2019s +15 Agility\u201d) and, for empty slots, what they use there. On the site it\u2019s against the player you compare with; in the bot\u2019s Gear & stats DM, against others of your class in the raid.',
      'Your weakest gear slot is named as the quickest upgrade when it\u2019s well below your average item level.',
      'Bot DMs: the Quick summary opens with the two biggest gains against the raid\u2019s top player of your class, with roughly how much DPS each is worth; Rotation & cooldowns has the full list, without repeating the same spell twice.',
    ],
  },
  {
    version: '0.63.0',
    date: '2026-12-30',
    changes: [
      'What to work on, when you compare with someone of your class, now says where the gap comes from, biggest first, with roughly how much DPS each point is worth: abilities they got more from (AoE on add fights flagged, with when to use it), buffs like your aspect kept up for less of the fight, damage over time uptime, potions, and enchants they have that you don\u2019t.',
      'Boss armor: when their raid kept Sunder Armor, Faerie Fire or Curse of Recklessness up and yours didn\u2019t, it shows under \u201cNot down to you\u201d, with the difference it made to physical hits.',
      'Missing enchants show in What to work on (weapon first), with or without a comparison, and on a whole night.',
      'Bot DMs: the Rotation page compares you with the raid\u2019s top damage dealer of your class over the kills you were both in, and puts where the gap comes from at the top of What to work on.',
    ],
  },
  {
    version: '0.62.0',
    date: '2026-12-30',
    changes: [
      'Hunters: a Ranged attack speed panel under Rotation & cooldowns shows the usual time between your Auto Shots next to the other hunters in the fight (or across the night). The quiver isn\u2019t in the logs, so it\u2019s a rough guide that may not be accurate: bow speed, haste and moving change it too.',
    ],
  },
  {
    version: '0.61.0',
    date: '2026-12-30',
    changes: [
      'Past raids: Kill times now follows the raid picked on the calendar: its bosses, across the nights that fought them (it was showing another raid\u2019s bosses). Click a dot to open that kill.',
      'Cooldowns read \u201c1 of 1 used\u201d, and are never shown as used more often than possible (talents and resets can bring a cooldown back sooner). On a whole night, each boss has its own line with when it was used.',
      'Names under Who was there on Past raids open that player\u2019s whole night on the Analyze page.',
    ],
  },
  {
    version: '0.60.0',
    date: '2026-12-29',
    changes: [
      'Whole night with a player picked now stays on the Analyze page and looks like a single fight\u2019s analysis: every boss kill they were in added up, with the same sections (overview, rotation and cooldowns, damage or healing by ability, gear and stats, buffs and survival). The DPS line runs boss after boss. Switching between a boss and Whole night keeps the player picked.',
      'Anyone signed in can open anyone\u2019s whole night this way. What went well and what to work on are only shown for your own characters (and to officers, raid leaders and loot council).',
      'Names under Who was there on Whole night open that player\u2019s whole night on the same page.',
    ],
  },
  {
    version: '0.59.0',
    date: '2026-12-29',
    changes: [
      'Anyone signed in can open anyone\u2019s night: pick them on Whole night, or click their name under Who was there (on the whole night and on Past raids cards). It shows their numbers boss by boss, the same as on Warcraft Logs. What went well and what to work on stay private to them (and officers, raid leaders and loot council), and goals to them.',
      'Names under Who was there open that player\u2019s night instead of their profile.',
    ],
  },
  {
    version: '0.58.2',
    date: '2026-12-29',
    changes: [
      'Fixed: browsers kept the \u201cno picture\u201d answer from before pictures worked, so the menu card and the full-body picture stayed empty for up to an hour. Answers without a picture aren\u2019t kept any more, and old ones are skipped.',
      'The full-body picture on the Warcraft Logs tab stands on a lit stone dais, like the character select screen.',
    ],
  },
  {
    version: '0.58.1',
    date: '2026-12-29',
    changes: [
      'Fixed: character pictures didn\u2019t load. WoW Forever\u2019s profile API has no realms (characters are just \u201cfirst-last\u201d), so the site now asks for them that way. A character shows up there from level 10, after logging out, and only if its account allows community sites (Battle.net Account Settings \u2192 Privacy \u2192 Game Data & Profile); pictures can take up to a day after that.',
    ],
  },
  {
    version: '0.58.0',
    date: '2026-12-29',
    changes: [
      'Character portraits now load: they come from Warcraft Logs (the game\u2019s own pictures), so nothing has to be set up. They show on your profile and on the menu card.',
      'New Warcraft Logs tab on your profile: for each of the guild\u2019s raids, your best and median performance, All Stars points and rank, and boss by boss your best %, highest DPS (HPS for healers), kills, fastest kill, median and All Stars, next to the game\u2019s full-body picture of your character. Read at most once an hour.',
      'Your profile header shows your level and All Stars points and rank in each raid, with a link to your page on Warcraft Logs.',
    ],
  },
  {
    version: '0.57.0',
    date: '2026-12-29',
    changes: [
      'The menu card shows your character\u2019s picture from the game (as on your profile), and anyone with more than one character can pick which one it shows. That choice is your main character, so your profile opens on it too. Without a main character, it shows whoever raided most recently.',
      'Character names are written the way the game writes them: \u201csuy bean\u201d becomes \u201cSuy Bean\u201d. New claims are fixed as they\u2019re made, and existing ones match the logs the next time their owner opens the site.',
      'Achievements link to where they happened: a first kill, record or deathless kill opens that fight, Full Clear and Not a Single Wipe open the night, and Perfect Attendance opens the roster.',
    ],
  },
  {
    version: '0.56.0',
    date: '2026-12-29',
    changes: [
      'Your character now sits at the top of the menu as a card (portrait, spec, item level, average parse and raids) with a \u201cView your profile\u201d button. Under it, \u201cYou\u201d has Latest night (marked new until you open it) and Your goals (with how many are still open). Your main character is the one shown. Not claimed yet? The card says how. On phones, your portrait in the top bar opens your profile.',
      'Character names on the roster, attendance, best parses, raid cards and Your night link to their profile (dotted underline) when its owner shares it with the guild or publicly, and yours always link to your own.',
      'The home page points you to your latest night until you\u2019ve opened it, or tells you how to claim a character.',
      'Comparing is easier to find: after picking a player, a line offers someone in this fight or anyone in another log, and the analysis overview has a \u201cCompare with another log\u201d button that opens it.',
      'Bot DMs after a raid have a Your profile button, and Your night has one too.',
      'Fixed: Shadow Word: Death showed as avoidable damage on every fight. Damage you do to yourself (Shadow Word: Death, Hellfire, Life Tap, Bloodrage, Demonic Runes, sapper charges) is never counted as avoidable now. Stored fights are worked out again the next time they\u2019re opened.',
      'Fixed: hovering Melee opened an unrelated Wowhead tooltip.',
    ],
  },
  {
    version: '0.55.1',
    date: '2026-12-15',
    changes: [
      'Claiming a character sends a DM confirming it\u2019s waiting for an officer (and says so if your DMs are closed). Approving or rejecting a claim on the Admin page now sends the same DM as doing it in Discord, and so does an officer adding a character for someone.',
    ],
  },
  {
    version: '0.55.0',
    date: '2026-12-15',
    changes: [
      'Hover an item or spell for its Wowhead tooltip (WoW Forever\u2019s database), and click it to open the page on Wowhead: gear (and gems) everywhere it\u2019s shown, and the spells in damage, healing and buff tables. Nothing extra is stored; the tooltips come from Wowhead.',
    ],
  },
  {
    version: '0.54.0',
    date: '2026-12-15',
    changes: [
      'Set up for WoW Forever throughout: no more Burning Crusade or Classic leftovers in the advice.',
      'Bloodlust and Heroism are gone (WoW Forever has none): no \u201cNo Bloodlust\u201d point on raid feedback, and no Bloodlust rows, bands or panels.',
      'No more suggestions to drink a potion before the pull, or to enchant your shoulders.',
      'Cooldowns: Elemental Mastery is Lightning Mastery. Only cooldowns confirmed in WoW Forever count when never pressed (Rapid Fire, Bestial Wrath, Recklessness, Blade Flurry, Lightning Mastery, Power Infusion); others count when used.',
      '/info: Wowhead links go to its WoW Forever database, and consumables say what to look for by role instead of listing Burning Crusade items. Stat tooltips drop the level-70 numbers.',
      'Only forever.warcraftlogs.com logs are accepted now (the testing site and Burning Crusade raid sizes are gone).',
    ],
  },
  {
    version: '0.53.2',
    date: '2026-12-15',
    changes: [
      'Claiming a character needs its first and last name (WoW Forever names have both, and the logs use both): /claim now asks for first_name and last_name. Adding a character on the Admin page takes both too.',
    ],
  },
  {
    version: '0.53.1',
    date: '2026-12-15',
    changes: [
      'Discord: with a raid channel set (DISCORD_RAID_CHANNEL_ID in Vercel), /raidstart and /raidend always post there, wherever they\u2019re typed. Without one, they still post where they\u2019re typed.',
    ],
  },
  {
    version: '0.53.0',
    date: '2026-12-10',
    changes: [
      'Comparisons go further: Damage breakdown shows the other player\u2019s share and casts beside each of your abilities, plus what only they used; Gear & stats shows both of you stat by stat and slot by slot, with average item level and missing enchants.',
      'Cooldowns: when no tracked cooldown was cast, it says so (and that Bloodlust and Heroism count for the raid, not one player) instead of an empty table.',
    ],
  },
  {
    version: '0.52.5',
    date: '2026-12-10',
    changes: [
      'Analyze a log: when no one can be picked on Whole night, the Player list now says why: the log has no boss kills yet, or none of your claimed characters are in it (officers, raid leaders and loot council can pick anyone).',
    ],
  },
  {
    version: '0.52.4',
    date: '2026-12-10',
    changes: [
      'Boxes side by side now end level: the last box in a shorter column grows to match (home page, Guild page, profile), and boxes in a row are all the same height.',
      'Rows of cards that wrap (achievements, the DM pages on Your night, bug reports) widen to fill a short last row instead of leaving a gap.',
    ],
  },
  {
    version: '0.52.3',
    date: '2026-12-10',
    changes: [
      'Fixed: cooldowns like Rapid Fire and Blood Fury showed without an icon. Casts (and their icons) now come from every cast in the fight, not Warcraft Logs\u2019 casts table, which leaves out spells cast only once or twice.',
      'Bosses Warcraft Logs has no picture for yet (the new WoW Forever raids) show its generic boss icon, as on its own pages, instead of an empty circle.',
    ],
  },
  {
    version: '0.52.2',
    date: '2026-11-30',
    changes: [
      'Fixed: a fight Warcraft Logs couldn\u2019t rank (its own Rankings page shows \u201cUnable to fetch data\u201d) also lost everyone\u2019s item level and gear. Rankings and player details are now asked for separately, and fights already stored fetch their missing details again.',
      'Missing parses are asked for a second way (as parses rather than rankings) when Warcraft Logs\u2019 rankings don\u2019t answer, at most every 6 hours per fight.',
    ],
  },
  {
    version: '0.52.1',
    date: '2026-11-30',
    changes: [
      'Profiles show character names as the game writes them (\u201cSuy\u201d, not \u201csuy\u201d as typed in /claim).',
      'The character picker is always on the profile header, with your main and any claim still waiting marked. With one character it says how to add another.',
      'What officers see for you: \u201cYour last raid\u201d is now your own last raid, and it opens there when you haven\u2019t raided in the last 4 weeks. No more \u201ccheck the spelling\u201d when a period is empty.',
    ],
  },
  {
    version: '0.52.0',
    date: '2026-11-30',
    changes: [
      'Profile Overview: your last 4 weeks at a glance (average parse, attendance, deaths per kill, consumables) with arrows against the 4 weeks before, the next thing to work on, your best parse on each boss (click one for that fight) and milestones: new personal bests, top parses, raids without a death, perfect attendance and goals reached.',
      'Profile Gear tab: what you wore in your latest raid, missing enchants, and your item level raid by raid next to the raid\u2019s.',
      'Goals can now be deaths (\u201cno more than 1 death a raid\u201d) or active time (\u201cactive 95%+\u201d) as well as a parse, with suggestions from your own numbers.',
      'Profile settings: pick your main character (your profile opens on it) and turn goal DMs on or off.',
      'A shared profile shows your milestones too, still praise only.',
      'Fixed: small text buttons (like \u201cShow all\u201d under achievements) were nearly invisible.',
    ],
  },
  {
    version: '0.51.0',
    date: '2026-11-30',
    changes: [
      'Your profile has a new layout: one character at a time with a header (portrait, spec, item level, a switcher if you have more than one) and tabs.',
      'New Raids tab: every guild raid your character was in, by month, with bosses, average and best parse and deaths. Click one for that night\u2019s pages.',
      'Progress & goals: your parse week by week, each boss, what officers see for you and your goals, together on one tab.',
      'Settings: choose who can see your profile. Private (the default), the guild, or anyone with the link. A share link shows only your best parse on each boss (75 and up), never averages, deaths or advice. Officers, raid leaders and loot council can always open it.',
    ],
  },
  {
    version: '0.50.3',
    date: '2026-11-30',
    changes: [
      'Fixed: cooldowns showing as never or barely used when they were (Rapid Fire \u201c0 of 9\u201d when the log has 9 casts). Casts and cooldowns are now counted from every cast in the fight instead of Warcraft Logs\u2019 summary table, which can leave out spells cast only once or twice. Until a fight\u2019s been read in full, a cooldown missing from that table is no longer called unused. Raids already stored are recounted automatically.',
    ],
  },
  {
    version: '0.50.2',
    date: '2026-11-27',
    changes: [
      'Clearer cooldown advice: instead of \u201cCooldowns left unused: Rapid Fire 0 of 9\u201d it now says \u201cRapid Fire could be used more. Rapid Fire: never used, ready 9 times (over all 10 bosses)\u201d, on the site, in DMs and in /performance.',
    ],
  },
  {
    version: '0.50.1',
    date: '2026-11-27',
    changes: [
      'Analyze a log: with \u201cWhole night\u201d picked, you can now pick a player to open their whole night, boss by boss (the \u201cYour night\u201d page). Your own characters; officers, raid leaders and loot council can pick anyone.',
    ],
  },
  {
    version: '0.50.0',
    date: '2026-11-27',
    changes: [
      'Your profile shows your own performance: the same report officers see for you (going well, what to work on, room to improve), worded for you, for the last raid, 4 weeks or 8 weeks. The officer note stays with officers.',
      'Performance: each person shows a \u201cDetails\u201d arrow and their name underlines on hover, so it\u2019s clear you can open them.',
      'The menu\u2019s groups (Fights, Raids, Guild) are split by a line and more space.',
    ],
  },
  {
    version: '0.49.1',
    date: '2026-11-27',
    changes: [
      'Cooldowns you never pressed now count: your class\u2019s and spec\u2019s own big cooldowns show as \u201c0 of 3\u201d instead of being left out, so \u201c1 of 1\u201d can\u2019t hide one you forgot. Site and Discord both, for raids read from now on and older ones as they\u2019re reopened.',
      'Discord\u2019s raid summary lists the same points as the raid page (up to six), instead of only the first four.',
    ],
  },
  {
    version: '0.49.0',
    date: '2026-11-27',
    changes: [
      'The menu is grouped: Fights (Analyze a log, Saved analyses), Raids (Past raids, Rankings) and Guild (Roster & attendance, Performance, Admin). Your night lights up Past raids.',
      'Each thing now lives in one place: the roster by role, raid times and attendance (with the officers\u2019 bench rotation) are on Roster & attendance, so Home and Past raids are shorter. Home keeps the guild, achievements, progress, recent reports, highlights and best parses.',
      'Performance: each player\u2019s name and spec sit on two lines in the Everyone table, so they line up.',
      'Tidying: unused sign-in helpers removed.',
    ],
  },
  {
    version: '0.48.0',
    date: '2026-11-27',
    changes: [
      'Your night: a page for each of your characters in each raid with the same five pages the bot DMs (Quick summary, Rotation & cooldowns, Damage or Healing, Gear & stats, Survival), plus boss by boss, against your last raid, your goals, the raid\u2019s achievements and your consumables. Open it from your profile, a raid on Past raids, the whole-night view, or the new button on every bot DM. Officers, raid leaders and loot council can open anyone\u2019s, like /check.',
      'Performance (officers, raid leaders and loot council): the /performance report on the site, built by the same code. Pick a period or one raid, filter by role or name, and see who\u2019s doing well, who could use a hand and what to watch for. Click anyone for what /performance character: says, who claimed them and the officer note, with a button to send it to you as a DM. An Everyone table adds kills, parses, deaths, active time, consumables and raids attended.',
    ],
  },
  {
    version: '0.47.0',
    date: '2026-11-27',
    changes: [
      'One voice for the site and the Discord bot: every \u201cwhat went well\u201d, \u201cwhat to work on\u201d, \u201croom to improve\u201d and \u201cwhat this means\u201d now comes from the same place, with the same limits and the same advice, so a DM, /performance, an analysis and a raid page never disagree.',
      'Limits that didn\u2019t match are now the same everywhere: active time is pointed out under 90% and praised from 95% (healers 60% and 85%); damage over time under 80% (praised from 90%); overhealing from 45% overall or 60% on one big spell; misses from 4% on a spell cast 10+ times. The officers\u2019 \u201croom to improve\u201d still looks for gains above those, by design.',
      'Your analysis now points out a missing flask or elixir (and food on longer fights), like the bot and raid summaries already did.',
    ],
  },
  {
    version: '0.46.3',
    date: '2026-11-27',
    changes: [
      'Player tooltips follow the mouse, next to the cursor, instead of sitting on top of the names above. With a keyboard or on touch they still show above the name.',
      'More spell icons in the meter tooltips (from the fight\u2019s spell list when the damage table has none).',
    ],
  },
  {
    version: '0.46.2',
    date: '2026-11-27',
    changes: [
      'Damage and healing meters in a new \u201ctinted glass\u201d style: names in their class color, a soft class-colored tint that strengthens toward the end of the bar, and a bright edge where it ends. Easier to read than the dark bars, especially on 25-player lists.',
    ],
  },
  {
    version: '0.46.1',
    date: '2026-11-27',
    changes: [
      'When a fight still has no parses after asking Warcraft Logs again, the breakdown says what Warcraft Logs answered, and that private reports are never ranked (making the report public or unlisted on Warcraft Logs fixes it).',
    ],
  },
  {
    version: '0.46.0',
    date: '2026-11-27',
    changes: [
      'Missing parses: Warcraft Logs ranks a fight a while after it\u2019s uploaded, so raids saved while they were being logged could be stored without parses for good. A kill with no parses now asks again when it\u2019s opened (at most every 6 hours) and keeps them once they\u2019re there. The meter says so while they\u2019re missing.',
      'Fight breakdown: hover anyone in Damage done or Healing done for their top 5 spells (with icons and their share), parse, DPS or HPS, share of the raid\u2019s total, active time or overheal, deaths, interrupts and item level.',
    ],
  },
  {
    version: '0.45.0',
    date: '2026-11-27',
    changes: [
      'Raid cards on Home say more: every boss as a portrait (grey until killed; a killed one opens its fastest kill), the last raid there (date, length, wipes, how many raids logged), what\u2019s next (the next boss and the best pull on it) or, once cleared, the fastest full clear, and a progress bar along the bottom.',
      'Testing: raid sizes for the Burning Crusade raids, so older test logs get their size badge. They go when fresh.warcraftlogs.com does.',
    ],
  },
  {
    version: '0.44.0',
    date: '2026-11-27',
    changes: [
      'New colors (Ironforge): stone charcoal with bronze buttons and amber accents. Buy me a coffee keeps its blue so it still stands out, and class, parse and item colors are unchanged. Discord embeds use the bronze too.',
      'More game imagery: spec icons next to names (Frost rather than just Mage) and role icons on the role groups; game icons on the number tiles; real achievement icons; spell icons in \u201cWhat this means\u201d; boss portraits in Progress and a boss picker on Rankings; item icons framed in their quality color on Gear; and a faded game icon on empty pages.',
      'Consumables on your analysis: flask, elixir, food and potion as icons with a tick or a cross (for fights read from now on).',
    ],
  },
  {
    version: '0.43.0',
    date: '2026-11-27',
    changes: [
      'Guild page: a period at the top (last 4 weeks, 8 weeks, 6 months or all raids) for the numbers, composition, raid times and attendance. It starts on the shortest period that has raids in it, so it isn\u2019t empty after a break.',
      'Analyses: a short \u201cWhat this means\u201d under the cast timeline, cooldowns, casts per minute, share of damage or healing, and damage taken, worked out from your numbers (gaps and how long they cost, missed cooldown uses, your main spells, misses, overhealing, avoidable damage), and against whoever you compared with.',
    ],
  },
  {
    version: '0.42.0',
    date: '2026-11-27',
    changes: [
      'A Guild page in the menu: the guild and its progress, the numbers for the last 8 weeks, the raid team by role with item levels (hover a name for more), a small calendar of raid nights and the usual raid times, and attendance.',
      'Profiles always show Your progress now. With raids in two different weeks out of the last 8 it\u2019s week by week; otherwise it compares your first and latest kill of each boss. Each boss now covers every guild raid, not just the last 12 weeks.',
      'Profile cards are wider, so the boss table fits, and Remove on a goal is a quieter link.',
    ],
  },
  {
    version: '0.41.0',
    date: '2026-11-27',
    changes: [
      'A more game-like look: player tooltips like the ones in game (hover a name in Composition, Who was there or the damage and healing lists), damage meter rows filled in each class\u2019s color, and gold for section titles and the page you\u2019re on.',
      'Achievements: a raid\u2019s first kills, full clears, new fastest kills, deathless kills, wipe-free nights and perfect attendance show as achievement banners on Home and on the raid\u2019s page.',
      'Your profile: whether your parse is going up or down, each boss from your first parse to your latest and best, and personal goals (a parse to reach on a boss). The bot DMs you when a raid gets you there. Run `supabase/migrate-0.41.sql` once.',
      'Wipes, pull by pull: for each boss that took wipes, how far each pull got (boss health left and phase, for raids saved from now on) and how long it lasted.',
      'Compare a raid with another one with the same bosses: raid time, wipes, deaths and each kill time side by side.',
      'Consumables: flasks, elixirs and food are now picked up. The raid\u2019s feedback has one point for potions and flasks together, and /check and /performance tell officers who missed them.',
      'Raid reminders add \u201cTonight, focus on\u201d: the last raid\u2019s raid-wide points to work on and the bosses that took wipes. No names.',
      'Attendance: a perfect-attendance tag, and for officers a bench rotation helper (who it\u2019s fairest to sit next and who\u2019s due a spot).',
      'Admin: the guild\u2019s Warcraft Logs link can be set under Guild details instead of WCL_GUILD_ID in Vercel.',
    ],
  },
  {
    version: '0.40.0',
    date: '2026-11-27',
    changes: [
      'A footer on every page, including Terms and Privacy: links to the main pages, What\u2019s new, Terms, Privacy and Buy me a coffee, plus a disclaimer that Guild Logs is an independent fan project, not affiliated with Blizzard, Warcraft Logs or Discord, and that their trademarks are theirs.',
      'Terms of Service: a Trademarks and game content section, with how to ask for something to be taken down. Privacy Policy: mentions that boss and raid pictures load from Warcraft Logs.',
      'The sidebar keeps just the version and Changelog link; Terms and Privacy moved to the footer.',
    ],
  },
  {
    version: '0.39.0',
    date: '2026-11-27',
    changes: [
      'Raid cards: each raid on Home\u2019s Progress, the Rankings page and the top of a raid\u2019s breakdown is a card with the raid\u2019s art, its size (10, 20 or 40) and its progress or ranks. Add your own art as `public/zones/<raid-name>.jpg` (e.g. `barrow-deeps.jpg`); otherwise Warcraft Logs\u2019 zone picture is blurred behind it.',
      'Empty pages now say what will show there and how to get it going, instead of just \u201cnothing yet\u201d.',
      'Admin: a setup checklist for the guild master and admins (Discord, Warcraft Logs, officer ranks, claimed characters, first raid). Each step ticks itself once done, and the list goes away when everything is.',
      'Testing: logs from fresh.warcraftlogs.com are accepted again alongside Forever. Remove it from `server/game.ts` when testing is done and run `supabase/cleanup.sql`.',
    ],
  },
  {
    version: '0.38.1',
    date: '2026-11-27',
    changes: [
      'Search engines and AI crawlers are asked to stay away: the site has a robots.txt that blocks them all, and every page says not to index it.',
      'The menu button no longer shows on desktop.',
    ],
  },
  {
    version: '0.38.0',
    date: '2026-11-04',
    changes: [
      'WoW Forever: the site now takes logs from forever.warcraftlogs.com only. Burning Crusade and Mists of Pandaria test logs are no longer accepted, and the testing-only cooldowns and potions are gone.',
      'A fresh start: `supabase/cleanup.sql` removes every raid, stored fight, analysis and benchmark from before Forever, keeping people, ranks, claims and settings.',
    ],
  },
  {
    version: '0.37.0',
    date: '2026-10-29',
    changes: [
      'Runs on Neon (or any Postgres) as well as Supabase: set `DATABASE_URL` instead of the Supabase settings. Nothing changes for sites already on Supabase.',
      'A step-by-step guide to running a copy for another guild, and a roadmap to one site that any guild can add on its own (`docs/new-guild.md`).',
    ],
  },
  {
    version: '0.36.7',
    date: '2026-10-27',
    changes: ['Past raids: clicking a raid\u2019s name opens its whole night on Guild Logs.'],
  },
  {
    version: '0.36.6',
    date: '2026-10-27',
    changes: [
      'Whole night: each boss shows its picture instead of \u201cKill\u201d, and clicking the boss\u2019s name opens its breakdown (the separate Breakdown link is gone). Bosses that weren\u2019t killed are grayed out.',
      'The raid\u2019s picture from Warcraft Logs sits next to its name on the Whole night view.',
    ],
  },
  {
    version: '0.36.5',
    date: '2026-10-27',
    changes: ['Home page Progress: each raid\u2019s table runs edge to edge inside its section and no longer spills out on phones.'],
  },
  {
    version: '0.36.4',
    date: '2026-10-27',
    changes: [
      'Phones: the menu folds into a menu button at the top, the page no longer scrolls sideways, the Rankings dropdowns sit side by side, and the Whole night boss list keeps each boss on one row with its Breakdown link.',
    ],
  },
  {
    version: '0.36.3',
    date: '2026-10-27',
    changes: ['Rankings lists every uploaded raid in the chosen raid zone under the ranks (date, bosses killed, raid time, raiders, wipes, deaths, item level), each opening its breakdown. With a boss picked, it lists the raids that boss was fought in, with the kill time, each opening that fight.'],
  },
  {
    version: '0.36.2',
    date: '2026-10-27',
    changes: ['`/performance character:` has a Room to improve section that finds gains even when someone is doing well: their weakest boss, downtime, unused cooldowns, missed potions, damage over time falling off, avoidable damage, overhealing and item level. Nothing is suggested at a 99+ parse.'],
  },
  {
    version: '0.36.1',
    date: '2026-10-27',
    changes: ['`/performance character:` one person\u2019s breakdown, boss by boss, in the same layout as the raid overview: what went well, what could use a hand (with tips), how they compare with the rest of the raid, and how to keep track. Pick a raid first and the list shows who was in it.'],
  },
  {
    version: '0.36.0',
    date: '2026-10-27',
    changes: [
      'New ranks on the Admin page: Raid leader (everything officers can do), Raid assist (`/raidstart`, `/raidend` and `/remind`) and Loot council (`/check` on anyone and `/performance`).',
      '`/performance` reads more plainly: \u201caverage parse 92 (highest 98)\u201d and \u201cdied 2 times in 3 kills\u201d, without the kill count after each name.',
    ],
  },
  {
    version: '0.35.3',
    date: '2026-10-27',
    changes: ['Officers can `/check` any character, not just their own, sent by DM with who claimed it. Everyone else still only sees their own characters.'],
  },
  {
    version: '0.35.2',
    date: '2026-10-27',
    changes: ['Analyze a log: pick any raid from Past raids (newest first) next to the link box, instead of copying its link from Warcraft Logs. Pasting a link still works.'],
  },
  {
    version: '0.35.1',
    date: '2026-10-27',
    changes: ['`/performance raid:` lists every raid on Past raids, newest first; type to search by name or date. Pasting a Warcraft Logs link (with ?fight= for one fight) still works.'],
  },
  {
    version: '0.35.0',
    date: '2026-10-27',
    changes: [
      '`/performance` takes a Warcraft Logs link: the performance breakdown for that raid, or one fight if the link has ?fight=.',
      'Every view has its own address: a loaded log, the whole night, a fight breakdown, a raid on Past raids and a raid or boss on Rankings. Share the address, and Back and Forward step through what you looked at.',
      'Past raids: a Copy link button on each raid.',
    ],
  },
  {
    version: '0.34.0',
    date: '2026-10-27',
    changes: [
      'New `/performance` command for officers, sent by DM: who\u2019s doing well and who could use a hand over the last raid, 4 weeks or 8 weeks, with what to look at for each person, things to watch for, and how to keep track. Tanks are judged on deaths and item level, not parses.',
    ],
  },
  {
    version: '0.33.6',
    date: '2026-10-26',
    changes: ['The Buy me a coffee button stands out in the sidebar, in the site\u2019s light blue.'],
  },
  {
    version: '0.33.5',
    date: '2026-10-26',
    changes: [
      'Past raids: each raid shows the guild\u2019s ranks in that raid under its title (hover for world, region or realm), with a link to Rankings.',
      'What went well and What to work on sit side by side again, each still opening on its own.',
    ],
  },
  {
    version: '0.33.4',
    date: '2026-10-26',
    changes: [
      'Under a fight\u2019s title: a Rankings link and the guild\u2019s ranks on that boss, or \u201cNo ranking available\u201d. The boss picture is no longer a link.',
      'Clicking a boss under Progress on the home page opens its fastest kill.',
      'An optional \u201cBuy me a coffee\u201d link in the sidebar (set SUPPORT_URL in Vercel to show it).',
    ],
  },
  {
    version: '0.33.3',
    date: '2026-10-26',
    changes: [
      'Boss pictures show for Classic logs too, which number their bosses differently.',
      'The whole-raid view of a fight uses the boss\u2019s picture as its big icon, linking to the boss\u2019s rankings. The line under a fight\u2019s title only appears when the guild is ranked on that boss.',
    ],
  },
  {
    version: '0.33.2',
    date: '2026-10-26',
    changes: ['Tidying: the last bit of inline styling is gone (game icons that don\u2019t load now show an empty frame), and unused styles were removed.'],
  },
  {
    version: '0.33.1',
    date: '2026-10-26',
    changes: [
      'Rankings: a dropdown picks the whole raid or one boss. The Progress and Speed tabs now work like the other toggles, and say so when there\u2019s no rank yet instead of showing dashes.',
      'Every fight analysis shows the boss\u2019s picture under the title, linking to its rankings, with the guild\u2019s first-kill ranks (hover for world, region or realm).',
    ],
  },
  {
    version: '0.33.0',
    date: '2026-10-26',
    changes: [
      'New Rankings page (in the sidebar): the guild\u2019s ranks in each raid (progress and speed; world, region and realm), and each boss\u2019s top guilds by first kill or fastest kill.',
      'The home page is leaner: the rank card and boss rankings moved to Rankings. Each raid under Progress shows its ranks as a small \u201c#412 | #120 | #3\u201d (hover for world, region or realm), and clicking a boss opens its rankings.',
    ],
  },
  {
    version: '0.32.1',
    date: '2026-10-26',
    changes: [
      'Home page: Best parses, Composition and Recently analyzed now use the full width of the page.',
      'Progress lists each raid as its own section, one under another; the biggest raid starts open and the others open with a click.',
    ],
  },
  {
    version: '0.32.0',
    date: '2026-10-26',
    changes: [
      'Boss rankings on the home page, like Raider.IO\u2019s: click a boss in Progress to see the top guilds from Warcraft Logs by first kill or fastest kill, for the world, your region or your realm, with your guild\u2019s place highlighted.',
    ],
  },
  {
    version: '0.31.3',
    date: '2026-10-26',
    changes: ['The home page shows a loader until the guild\u2019s details are in, instead of filling in piece by piece.'],
  },
  {
    version: '0.31.2',
    date: '2026-10-26',
    changes: [
      'Past raids: the calendar and the raid are stacked, each the full width of the page. The calendar shows each raid\u2019s name next to its kill count.',
      'Bosses on a raid are now pills with the boss\u2019s picture from Warcraft Logs, kill time and wipes; click one for its breakdown. Bosses that weren\u2019t killed have a red outline.',
      'What went well and What to work on are stacked and closed by default; click either to open it.',
    ],
  },
  {
    version: '0.31.1',
    date: '2026-10-26',
    changes: [
      'With more than one current raid, the home page\u2019s rank card and Best parses each have a raid picker, and start on the raid with the most bosses instead of whichever was raided last. Progress lists the biggest raid first, then the most recently raided.',
    ],
  },
  {
    version: '0.31.0',
    date: '2026-10-26',
    changes: [
      'Guild details on the Admin page (guild masters and admins): the guild\u2019s name and picture come from the Discord server, and can be replaced with your own; clear them to go back to Discord\u2019s. There\u2019s also an About text shown under the guild\u2019s name on the home page.',
    ],
  },
  {
    version: '0.30.0',
    date: '2026-10-26',
    changes: [
      'The home page is laid out like a Warcraft Logs guild page, with a side column for the newest raid\u2019s ranks (Progress and Speed, world rank up front, linking to Warcraft Logs), the usual raid schedule worked out from the last 8 weeks, recent reports and the last raid\u2019s highlights.',
      'New Best parses table on the home page: everyone\u2019s best parse on each boss of the newest raid over the last 8 weeks, with Damage, Healers and Tanks tabs.',
      'The roster is now Composition: tanks, healers and damage in their own columns, with item level and raids attended.',
    ],
  },
  {
    version: '0.29.0',
    date: '2026-10-26',
    changes: [
      'The home page is now a guild page: realm and faction, progress in each raid with every boss\u2019s first kill, number of kills and fastest kill, the guild\u2019s Warcraft Logs ranks (world, region, realm) linking to Warcraft Logs, and the roster with attendance over the last 8 weeks.',
    ],
  },
  {
    version: '0.28.1',
    date: '2026-10-26',
    changes: ['Discord: a friendlier reply after reporting a bug, saying to DM suy directly if it\u2019s urgent.'],
  },
  {
    version: '0.28.0',
    date: '2026-10-26',
    changes: [
      'Bug reports from the Report a bug button are kept and shown on the Admin page as cards: mark them fixed (optionally telling the reporter by DM, with a note), reopen them, or delete them. Sending a report no longer fails when no bug channel is set up.',
    ],
  },
  {
    version: '0.27.1',
    date: '2026-10-26',
    changes: ['Potions are only judged once at least half the night\u2019s bosses have been read in full, and say how many were checked.'],
  },
  {
    version: '0.27.0',
    date: '2026-10-26',
    changes: [
      'Discord: My overview is gone (the quick summary covers it). The quick summary is shorter and ends with your personal bests from the night instead of a boss-by-boss guild list.',
      'Damage and healing breakdowns are condensed: top abilities, only where you differ from others of your spec, and DPS (or HPS) with parse per boss.',
      'Bosses where you did nothing (like Chess Event) no longer count towards your averages or weakest boss.',
    ],
  },
  {
    version: '0.26.3',
    date: '2026-10-26',
    changes: ['Mana over the fight is removed: this game version\u2019s logs don\u2019t record the mana pool in a form Warcraft Logs can read. Fights are read with less data as a result.'],
  },
  {
    version: '0.26.2',
    date: '2026-10-26',
    changes: [
      'Mana is read more reliably from Warcraft Logs, for the mana-over-the-fight chart on a healer\u2019s Overview (it says why when there\u2019s none). Stored fights are read again to pick it up.',
      'Casts per minute lists everything cast, so healers see their heals and totems, not only damage spells.',
    ],
  },
  {
    version: '0.26.1',
    date: '2026-10-26',
    changes: [
      'Spell names and icons come from Warcraft Logs\u2019 own tables when its spell list doesn\u2019t answer, instead of showing spell numbers.',
      'Fights stored by an older version are read again (when opened, by the 5-minute job, or with Read now), and Check stored data shows what each read received, including mana.',
    ],
  },
  {
    version: '0.26.0',
    date: '2026-10-26',
    changes: [
      'Shared analysis links open for anyone, read-only, with a Sign in with Discord button. Everything else (analyzing, Past raids, History) stays for guild members.',
      'Someone who leaves the guild\u2019s Discord loses access within 10 minutes, with a page explaining why, instead of keeping it until their sign-in runs out.',
    ],
  },
  {
    version: '0.25.3',
    date: '2026-10-26',
    changes: ['Discord: /raidstart and /raidend post in the thread (or channel) they\u2019re typed in, so each raid can have its own thread.'],
  },
  {
    version: '0.25.2',
    date: '2026-10-23',
    changes: ['Discord: /raidstart always posts the live log in the raid log channel, and /raidend always posts the summary in the summary channel, wherever they\u2019re typed.'],
  },
  {
    version: '0.25.1',
    date: '2026-10-23',
    changes: [
      'A raid ended with /raidend starts being read straight away, so it\u2019s on the calendar within a minute or two.',
      'Officers: Check stored data and Read now on each Past raids card; guild masters and admins can also read a raid again from scratch.',
      'An analysis of a fight that isn\u2019t fully read yet now says so and why, instead of quietly leaving out mana, tank swings and the rest. Tank swings also show in the Overview\u2019s fight facts.',
    ],
  },
  {
    version: '0.25.0',
    date: '2026-10-23',
    changes: [
      'Potions (including pre-pots), your damage-over-time uptime and the debuffs kept on the boss, with feedback on the site and in Discord.',
      'Deaths show the last hits and the healing received in the 10 seconds before.',
      'Healers: mana over the fight, and when it ran out. Tanks: dodges, parries, blocks and crits from the boss.',
      'Against the guild: where a fight sits among the guild\u2019s own kills of that boss in your spec, on analyses and in your Discord summary. Profiles and /check show parses week by week.',
    ],
  },
  {
    version: '0.24.0',
    date: '2026-10-23',
    changes: [
      'Guild masters and admins can delete a raid from Past raids (Delete raid on its card). Everything stored for it goes too, including saved analyses of that log; adding it again reads it from Warcraft Logs as a new raid.',
    ],
  },
  {
    version: '0.23.0',
    date: '2026-10-23',
    changes: [
      'Each boss fight is read from Warcraft Logs once and stored. Analyses, gear and charts, breakdowns, Whole night and the Discord DMs and raid summary all come from that copy, so the site and Discord always match, and fights already read open instantly.',
      'About a tenth of the Warcraft Logs requests and database space of before. Gear keeps item names, the cast timeline keeps auto attacks, and pet damage stays labeled.',
      'Once a fight has been read, picking it (or a player, or who to compare with) shows the analysis straight away, with no need to click Analyze. Fights not read yet still wait for the click.',
    ],
  },
  {
    version: '0.22.0',
    date: '2026-10-23',
    changes: [
      '\u201cWhole night\u201d is the first choice in the boss list, and opens by default: every boss with kill times and wipes, raid time, deaths, who was there, what went well and what to work on, and everyone\u2019s DPS, HPS and parses across the night. Bosses still being read fill in on their own.',
      'Past raids: a new raid gets its card as soon as its report is read, and opening its whole night brings the card up to date.',
    ],
  },
  {
    version: '0.21.0',
    date: '2026-10-23',
    changes: [
      'Ranks: Admin, Guild master, Officer and Raider, shown in the menu and on profiles. Taken from Discord by default; a rank set on the Admin page wins, and the bot uses the same ranks.',
      'Admin page for officers and above: edit anyone below your rank (rank, display name, officer note, site access, and adding, approving or removing characters). Every change is noted in the activity log.',
    ],
  },
  {
    version: '0.20.1',
    date: '2026-10-23',
    changes: ['Past raids and the home page show a raid as soon as its report is read (bosses, kill times, who was there), instead of waiting for every boss to be saved; deaths and the summary fill in as each kill is read.'],
  },
  {
    version: '0.20.0',
    date: '2026-10-23',
    changes: [
      'Home page: the guild\u2019s Discord server and member count, the next raid from /remind, raid numbers for the last 8 weeks, the latest raids with kill times, the last raid\u2019s highlights, your characters and recent analyses.',
      'Your profile (click your name in the menu): a card for each claimed character with class, spec, level, realm, item level, attendance, latest raid and parse, and a link to analyze their best boss.',
    ],
  },
  {
    version: '0.19.0',
    date: '2026-10-23',
    changes: [
      'Admin page (site admins only): everyone who has signed in or used the bot, their Discord server, officer or member, when they first connected and last signed in, their claimed characters, and a 90-day sign-in log.',
    ],
  },
  {
    version: '0.18.0',
    date: '2026-10-23',
    changes: [
      'Sign in with Discord: only members of the guild\u2019s server get in, and your name and avatar show in the menu. The guild password still works while it\u2019s set.',
      'Officer-only actions: only officers can add raids to Past raids, checked with Discord each time.',
      'Sign-ins and raids added on the site are noted in the activity log channel.',
    ],
  },
  {
    version: '0.17.0',
    date: '2026-10-23',
    changes: [
      'Two healers are compared on healing: HPS, healing parse, overheal, active time and spells side by side, with feedback on where the gap is.',
      'Discord: healers\u2019 DM pages are about healing (HPS, healing parse, overheal, place among the healers, spells), and the raid summary counts healers by their healing parse.',
    ],
  },
  {
    version: '0.16.0',
    date: '2026-10-23',
    changes: [
      'Healing done tab beside Damage done: HPS, healing parse, healing over the fight, healing by spell with overheal, and healer-focused feedback. Opens by default for healers.',
      'Buffs & survival: damage taken over the fight, with what hit hardest at each moment and when you died.',
    ],
  },
  {
    version: '0.15.0',
    date: '2026-10-21',
    changes: [
      'Past raids: a calendar of raid nights, with a card for each (bosses, kill times, wipes, deaths, what went well and what to work on) and who was there.',
      'Attendance over the last 4 weeks to all raids, and kill times per boss across the weeks.',
      'Raids ended with /raidend are added automatically; older logs can be added from the page (optionally, the guild\u2019s new uploads too).',
      'Each raid is saved in full in the background, so boss breakdowns, player analyses and the Discord bot keep working when Warcraft Logs is down.',
    ],
  },
  {
    version: '0.14.0',
    date: '2026-10-20',
    changes: [
      'Fight breakdown: plain-language “What went well” and “What to work on” for the whole raid, without naming anyone in what to work on. Enchants stay in your own DM summary.',
      'Discord: the /raidend summary includes the same raid-wide highlights, without naming anyone.',
      'Discord: every DM page now leads with headline numbers, then short \u201cWhat went well\u201d and \u201cWhat to work on\u201d points, with boss-by-boss detail and comparisons to others of your spec.',
      'Active time is averaged by fight length and leaves out kills under a minute and fights you died in, so short kills no longer flag most of the raid as idle. Tanks and healers aren\u2019t judged on it in the raid summary.',
      'Pet damage (hunter and warlock pets) is split out and labeled with the pet\u2019s name, e.g. \u201cMelee (pet: Kitty)\u201d, with its share of your total; DMs list pets the same way.',
      'Discord: optional activity log channel (who used which command or button, where, when, and whether it worked), without anything people typed.',
      'Discord: /help lists every command and what it does.',
      'Discord: the /raidend summary has an \u201cOpen on Guild Logs\u201d button that opens that log on the site.',
      'Discord: \u201cMade by suy\u201d in the raid summary footer, and a Report a bug button (raid summary and /help) with a short form.',
      'Discord: slow database answers are retried, and a claim that timed out is checked before trying again, so it isn\u2019t made twice.',
      'Warcraft Logs sign-in is shared between requests and retried when Warcraft Logs is briefly unavailable (the \u201cauth failed (503)\u201d error after the site has been idle). If one Warcraft Logs site\u2019s sign-in is down, the others are tried.',
      'Discord: a test link for the activity log that says why it can\u2019t post, if it can\u2019t.',
      'The scheduler key (CRON_SECRET) ignores stray spaces or quotes pasted into Vercel.',
    ],
  },
  {
    version: '0.13.2',
    date: '2026-10-20',
    changes: ['Fight breakdown: raid DPS over the fight is built from the raid\u2019s damage events, with Warcraft Logs\u2019 graph as a backup.'],
  },
  {
    version: '0.13.1',
    date: '2026-10-20',
    changes: [
      'Fight breakdown: everyone in the fight is included, including healers who did no damage, so healing totals and the tank, healer and damage counts are right.',
      'Fight breakdown: raid DPS over the fight chart, with Bloodlust marked.',
      'Pet and totem healing is added to its owner.',
    ],
  },
  {
    version: '0.13.0',
    date: '2026-10-20',
    changes: [
      'Whole-raid fight breakdown, the default when no player is chosen: raid DPS and HPS, damage and healing meters with parses, deaths, Bloodlust timing, damage taken by ability, composition, interrupts, dispels and avoidable damage.',
      'Loading a report without a player in the link shows the breakdown straight away. Click anyone in it to analyze their fight.',
    ],
  },
  {
    version: '0.12.2',
    date: '2026-10-20',
    changes: ['Bot: the database now guarantees each character can only be claimed by one person, even if two people claim it at the same moment.'],
  },
  {
    version: '0.12.1',
    date: '2026-10-20',
    changes: [
      'Cast timeline: auto attacks (Auto Shot, Melee) are read from damage events when Warcraft Logs leaves them out of the casts.',
      'Bot: using /raidstart with a log that was used before reopens it, so /raidend works.',
    ],
  },
  {
    version: '0.12.0',
    date: '2026-10-20',
    changes: [
      'Cast timeline in the style of Warcraft Logs: auto attacks shown, casts colored by ability, and a legend to hide or show each ability.',
      'Cast timeline zooms with the scroll wheel, drags to move, and double-click resets.',
      'Bot: /raidend no longer takes a link. It ends the raid you started with /raidstart, and only you can end it.',
    ],
  },
  {
    version: '0.11.3',
    date: '2026-10-20',
    changes: ['Cast timeline: the hover tooltip follows the cursor and lists every cast and active Bloodlust or cooldown at that moment.'],
  },
  {
    version: '0.11.2',
    date: '2026-10-20',
    changes: ['Cast timeline: hover to see what was cast at that moment, and when Bloodlust and your big cooldowns were up.'],
  },
  {
    version: '0.11.1',
    date: '2026-10-20',
    changes: ['For testing: Mists of Pandaria logs (classic.warcraftlogs.com) can be loaded again, with their own cooldown list, and stat tooltips leave out the level-70 numbers on them.'],
  },
  {
    version: '0.11.0',
    date: '2026-10-20',
    changes: [
      'Burning Crusade only: links from other Warcraft Logs sites are turned away, and the Mists of Pandaria cooldowns are gone.',
      'Removed leftovers from old comparison options (top-ranked parse, previous kill, auto).',
      'Database cleanup script (supabase/cleanup.sql) to clear out non-Burning Crusade data and old caches.',
      'Game-specific content is marked in the code, ready to swap for WoW Forever.',
    ],
  },
  {
    version: '0.10.2',
    date: '2026-10-20',
    changes: [
      'Cooldowns are tracked for Mists of Pandaria Classic logs (classic.warcraftlogs.com) as well as Burning Crusade, using each version\u2019s own cooldown times.',
    ],
  },
  {
    version: '0.10.1',
    date: '2026-10-20',
    changes: [
      'Bot: /remind posts the announcement in the channel it was used in, and can create a Discord event.',
      'Bot: /raids suggests the latest raids from /raidstart as you type, or takes a pasted link.',
      'Bot: new "Quick summary" button with what went well and what to work on.',
    ],
  },
  {
    version: '0.10.0',
    date: '2026-10-21',
    changes: [
      'Discord bot: /raidstart, /raidend, /raids, /check, /claim, /unclaim, /remind and /info.',
      'Raid summaries in the raid channel, with buttons that DM each person their own overview, rotation, damage, gear and survival.',
      'Character claims approved by officers.',
      'Links from the bot open the site with the log already loaded.',
      'Privacy Policy updated for the bot.',
      'The bot runs as one function to stay within the free Vercel plan.',
    ],
  },
  {
    version: '0.9.2',
    date: '2026-10-20',
    changes: ['Terms of Service and Privacy Policy pages, linked in the menu and on the password page. Both open without the password.'],
  },
  {
    version: '0.9.1',
    date: '2026-10-20',
    changes: ['Changelog page, linked next to the version number in the menu.'],
  },
  {
    version: '0.9.0',
    date: '2026-10-20',
    changes: [
      'Player and Compare lists only show people who were in the chosen fight (no more "Unknown" entries).',
      'Compare with anyone in the same fight, or load a second log and pick someone from it.',
      'Comparisons check spec as well as class (Balance vs Feral counts as different).',
      'DPS over the fight is built from damage events, so it matches Warcraft Logs.',
      'Buffs & survival: damage taken summary, likely avoidable damage and raid median.',
      'Stat tooltips leave out level-70 numbers on non-Fresh logs.',
    ],
  },
  {
    version: '0.8.1',
    date: '2026-10-19',
    changes: ['Content centered next to the menu.', 'Pie chart added to Damage breakdown.'],
  },
  {
    version: '0.8.0',
    date: '2026-10-19',
    changes: [
      'Sidebar menu with sections per fight: Overview, Rotation & cooldowns, Damage breakdown, Gear & stats, Buffs & survival, Side by side.',
      'Overview with stat cards and differences against your comparison.',
      'Gear, stats and the DPS chart load for every analysis.',
    ],
  },
  {
    version: '0.7.0',
    date: '2026-10-19',
    changes: [
      '"What worked well" next to "What to work on".',
      'No comparison is the default.',
      'Stats at the pull: full width, with tooltips on what each stat does for your class.',
      'Guild logo in the menu and browser tab.',
    ],
  },
  {
    version: '0.6.0',
    date: '2026-10-19',
    changes: ['New look based on the Guild Logs design: Geist and Iosevka Charon Mono fonts, all styling in theme.css.'],
  },
  {
    version: '0.5.0',
    date: '2026-10-19',
    changes: ['"Just my stats" dashboard: DPS over the fight, damage by ability pie chart, gear with enchants, stats.'],
  },
  {
    version: '0.4.1',
    date: '2026-10-19',
    changes: ['Time limits on Warcraft Logs requests, with a clear message when one is slow.', 'Progress steps stay visible when something fails.'],
  },
  {
    version: '0.4.0',
    date: '2026-10-19',
    changes: ['Faster analysis with caching.', 'Character portraits.', 'Step timings while analyzing.', 'Version number in the header.'],
  },
  {
    version: '0.1.0',
    date: '2026-10-19',
    changes: [
      'First release: paste a Warcraft Logs link, pick a fight and player, get a summary of what to work on.',
      'Whole site behind one guild password; analyses saved to Supabase.',
      'Compare with players in the raid, with a warning for other classes.',
      'Share links for each analysis, which also show the form so others can change the comparison.',
      'Game icons for classes and abilities, Warcraft Logs-style dark theme.',
    ],
  },
];
