# About Guild Logs (outline)

A rough outline for the About page, to be laid out in Figma. Each section lists the screenshot it
needs; upload those to `public/about/` with the file names given (see `public/about/README.md`).
Wording is a first pass: short sentences, American English, US dates.

---

## 1. What Guild Logs is

- A website and a Discord bot for the guild that turn our Warcraft Logs into plain-English feedback.
- Built for WoW Forever raids. Free, no ads, made by a guild member.
- It reads the logs; it never changes them. Everything starts from a log someone uploaded to Warcraft Logs.
- Two places, same numbers: the site (guildlog.uk) for digging in, the bot for quick answers in Discord.
- Not affiliated with Blizzard, Warcraft Logs or Discord.

Screenshot: `01-hero-home.png` (the home page with the guild's latest raid)

## 2. How it works, in four steps

1. **Someone logs the raid.** The logger records with Warcraft Logs as usual and uploads (live logging works too).
2. **An officer starts and ends the raid in Discord.** `/raidstart` posts the live log link; `/raidend` posts the night's summary.
3. **Guild Logs reads each boss kill once** from Warcraft Logs and keeps a compact copy, so everything after that is quick and doesn't wait on Warcraft Logs.
4. **Everyone gets their own feedback**: a summary in the raid channel, personal pages by DM, and the full detail on the site.

Screenshot: `02-how-it-works-flow.png` (a simple diagram: log → Warcraft Logs → Guild Logs → site and Discord)

## 3. Getting started (for raiders)

1. Sign in to the site with Discord (you need to be in the guild's server).
2. In Discord, use `/claim` with your character's first and last name, as the game shows them. An officer approves it.
3. After the next raid, press a button on the raid summary to get your night by DM, or open **Your night** on the site.
4. Set a goal on your profile; the bot DMs you when a raid gets you there.

Screenshot: `03-getting-started-claim.png` (the /claim command and the approval message)

## 4. The website, page by page

### Analyze a log
- Paste a Warcraft Logs link (or pick a past raid), choose a boss and a player.
- You get: DPS or HPS, parse, active time, a damage-over-the-fight chart, damage by ability, cooldowns, buffs, survival, gear.
- **What to work on** and **What worked well**: specific points with the reason and what to try.
- Compare with someone else in the same fight, or in another log.
- **Whole night**: every boss at once; pick a player to see their whole night.
- Share any analysis with a link (works for people who aren't signed in).

Screenshots: `04-analyze-overview.png`, `04-analyze-work-on.png`, `04-analyze-compare.png`

### Saved analyses
- Every analysis you've run, to open again or share.

Screenshot: `05-saved-analyses.png`

### Past raids
- Every guild raid as a card: bosses killed, time, wipes, deaths, item level, who was there.
- Achievements for the night (full clears, fastest kills).
- Open a raid for the whole night, or **Your night** for your own pages.

Screenshots: `06-past-raids-cards.png`, `06-past-raids-achievements.png`

### Your night
- One character's raid: the same five pages the bot DMs (Quick summary, Rotation & cooldowns, Damage or Healing, Gear & stats, Survival), plus boss by boss, against your last raid, your goals and consumables.

Screenshot: `07-your-night.png`

### Rankings
- How the guild ranks on each boss: progress and speed, against the world, region or realm.

Screenshot: `08-rankings.png`

### Roster & attendance
- Who raided in the period you pick, how often, and each raid as a dot.
- Officers also get a bench rotation helper.

Screenshot: `09-roster-attendance.png`

### Performance (officers, raid leaders, loot council)
- Who's doing well and who could use a hand, over the last raid, 4 weeks or 8 weeks.
- Everyone's numbers in one table: parse, deaths, active time, consumables, attendance.
- Click anyone for their details and the officer note. Send any of it to yourself by DM.

Screenshot: `10-performance.png`

### Your profile
- **Overview**: your last 4 weeks (parse, attendance, deaths, consumables), the next thing to work on, your bests and milestones.
- **Raids**: every raid you were in; click one for that night.
- **Progress & goals**: your parse week by week, each boss, what officers see for you, your goals and suggested ones.
- **Gear**: what you last wore, missing enchants, item level raid by raid.
- **Settings**: your main character, goal DMs, and who can see your profile.

Screenshots: `11-profile-overview.png`, `11-profile-raids.png`, `11-profile-goals.png`, `11-profile-gear.png`, `11-profile-settings.png`

### Admin (officers)
- Ranks, claims, guild details and settings.

Screenshot: `12-admin.png`

## 5. The Discord bot

Every command, who it's for, and where the answer goes. Anything about one character goes to a DM
(or a reply only you can see); the raid channel only gets raid-wide information.

| Command | Who | What it does |
|---|---|---|
| `/help` | Everyone | What the bot can do and how to use each command (only you see it). |
| `/claim first_name: last_name: realm:` | Everyone | Claim your character (first and last name) so the bot can send you your summaries. An officer approves it. |
| `/unclaim character:` | Everyone | Remove one of your claimed characters. |
| `/check character:` | Everyone (officers: anyone) | Your character's class, spec, item level, stats and last raid, by DM. |
| `/raids raid:` | Everyone | Your summaries for one of the last 5 raids, or any Warcraft Logs link, by DM. |
| `/info consumables role:` | Everyone | Flasks, elixirs, food, potions and weapon buffs for your role. |
| `/info lookup search:` | Everyone | Look up an item or spell on Wowhead. |
| `/raidstart link: logger: note:` | Officers | Post tonight's live log. |
| `/raidend` | Officers | End the raid and post its summary: what went well and what to work on, raid-wide. |
| `/remind message: time: day: place: consumables: ping: event:` | Officers | Schedule a raid reminder, optionally with a consumables checklist and a Discord event. |
| `/performance range: raid: character:` | Officers, raid leaders, loot council | Who's doing well and who could use a hand, by DM. |

- After `/raidend`, the summary has buttons: **Quick summary**, **Rotation & cooldowns**, **Damage breakdown**, **Gear & stats**, **Survival**. Each sends you your own page by DM.
- If your DMs are closed, the bot shows it to you privately instead.
- Goal reached? The bot DMs you (you can turn this off in your profile settings).

Screenshots: `13-bot-raid-summary.png`, `13-bot-dm-pages.png`, `13-bot-help.png`

## 6. Privacy: who sees what

- **The raid channel** only ever gets raid-wide information. Nobody is named for doing badly.
- **The site names people only to praise them** (bests, achievements, milestones).
- **Your own numbers and advice** are for you, by DM or on your profile.
- **Officers, raid leaders and loot council** can see anyone's numbers, to help, not to shame.
- **Your profile is private by default.** You can open it to the guild or to anyone with the link; others only ever see your bests and milestones.
- Sign-in is with Discord. The site keeps your Discord name and avatar, your claims, goals and settings; nothing else.

Screenshot: `14-privacy-settings.png` (the "Who can see your profile" setting)

## 7. Where the numbers come from

- **Warcraft Logs**: every number starts there (damage, healing, casts, buffs, deaths, gear, parses).
- **Parses** are Warcraft Logs' own. If Warcraft Logs hasn't ranked a fight, the site says so rather than guessing.
- **Active time, cooldowns, potions, damage over time and avoidable damage** are worked out by Guild Logs from every event in the fight.
- **The advice** comes from simple, shared rules (for example: active time under 90%, a cooldown ready more often than it was pressed). The site and the bot use the same rules and the same words.
- Analyses are automated and can be wrong: treat them as a starting point, not a final judgement.

## 8. Under the hood (short)

- Each boss kill is read from Warcraft Logs once and stored compactly; the huge combat log files are never stored here.
- Raids keep full detail for 90 days, then a lighter summary.
- Runs on Vercel and a Postgres database; the bot runs on Discord's interactions, so it's always on with no server to keep running.
- Icons come from Wowhead's icon library and boss pictures from Warcraft Logs.

## 9. Questions

- **My parse is missing.** Warcraft Logs ranks fights a little after upload, and some fights it can't rank. The site checks again every few hours.
- **The bot didn't DM me.** Check that your character is claimed and approved, and that your Discord DMs are open for the server.
- **My character's name is wrong.** Claim it as it appears in the game; the site shows the name from the logs.
- **Something looks off.** Use Report a bug in Discord, with the link to the fight.

## 10. Credits

- Made by suy for the guild. Support link (Buy me a coffee).
- Thanks to Warcraft Logs for the data and Wowhead for the icons.
- Link to What's new (changelog), Terms and Privacy.
