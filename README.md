# HC Lány – stats widgets from GameStats

Every 15 minutes (started by cron-job.org, see [Schedule](#schedule)) a GitHub Action checks the BNB Cup data from GameStats
(https://mini.gamestats.cz/i/bnb-cup), builds small HTML widgets for HC Lány and
publishes them on GitHub Pages. The club's previous website (https://hclany.estranky.cz/) embeds
them with an `<iframe>`, so the pages there never need manual updates.

Since December 2026 the club's main website is https://hclany.cz, built from the separate
repository [jeschkelukas/hc-lany-web](https://github.com/jeschkelukas/hc-lany-web) with its own
data update (it shares no code or data with this repository). The estranky website stays online,
with a banner on its homepage pointing to the new one (`embeds/uvod.html`), and these widgets keep
it up to date.

The repository also keeps the HTML pasted into the club website (`embeds/`), including the
hand-written committee page with photos (see [Committee page](#committee-page)).

## Widgets

| Widget | URL | Iframe height |
| --- | --- | --- |
| Player scoring (HC Lány points leaders) | https://jeschkelukas.github.io/hc-lany/bodovani/ | auto (fallback 1320) |
| League standings (HC Lány's league) | https://jeschkelukas.github.io/hc-lany/tabulka/ | 400 |
| HC Lány schedule | https://jeschkelukas.github.io/hc-lany/rozpis/ | auto (fallback 940) |
| Homepage overview | https://jeschkelukas.github.io/hc-lany/prehled/ | auto (fallback 670) |

Embed snippet (change `src` and `height` per widget):

```html
<iframe src="https://jeschkelukas.github.io/hc-lany/rozpis/" width="100%" height="940" scrolling="no" style="border:0;overflow:hidden" loading="lazy" title="Rozpis utkání HC Lány"></iframe>
```

**Auto-height.** The embeds in `embeds/` add a small script below the iframe
(`embeds/auto-height.html`): every widget page, including a game detail opened inside the same
iframe, posts its height (`{ hcLanyHeight, nav }`, on load and when the iframe width changes),
the script sets the iframe to it and answers `{ hcLanyAuto: true }`, accepting messages only from
`https://jeschkelukas.github.io`. Only after that answer do the schedule (otherwise stretching
its rows to the fixed height) and the game detail (otherwise scrolling inside itself) switch to
their natural height (`html.auto`), so a game detail of any length shows without scrolling, the
scoring table follows the number of players, and a page without the script keeps the fixed
heights above. When a result is clicked low in the schedule, the script scrolls the iframe back
into view for the detail (`nav`).

The widget text is in Czech, because it is shown on the club's Czech website.

The exact HTML pasted into each page of the club website is kept in `embeds/` as a backup:

| File | Club website page |
| --- | --- |
| `uvod.html` | Homepage intro box (new-website banner, welcome text, overview iframe) |
| `bodovani.html` | Kanadské bodování 2026/2027 |
| `tabulka.html` | Tabulka soutěže 2026/2027 |
| `rozpis.html` | Rozpis utkání 2026/2027 |
| `vybor.html` | Výbor HC Lány (pasted directly, no iframe) |
| `auto-height.html` | The iframe auto-height script alone (already part of the three embeds above) |
| `mobilni-hlavicka.html` | Site-wide CSS in the "Vlastní kód" module: header photo keeps its ratio on phones |
| `header/` | Header photos: the current one (Winter Classic 2026 team, cropped from Rajče, 1070 × 400) and a backup of the previous one (`ulogo.966861`, 535 × 200) |

## What each widget shows

- **Player scoring** (Czech *kanadské bodování*: points = goals + assists, as in the NHL
  scoring leaders) – team totals strip (scorers, goals, assists, points), an
  accent-insensitive player search, and the whole roster with jersey numbers and photo thumbnails: scorers first,
  then players without a point, most games played first. Players (and goalies) whose GameStats
  page shows no game played are left out; one whose page could not be read yet shows dashes
  instead of zeros and no rank. Tied players share a rank (dense ranking). Stat columns are
  sortable by click. Goalies (position "Brankář" on their GameStats page) are not ranked
  with the skaters but get their own table below it, with the usual goalie line as far as
  GameStats allows: games (Z), wins/ties/losses (V/R/P, hidden on phones), goals against
  (OG), goals-against average (Ø) and shutouts (ČK). A goalie is credited with every game his
  player page lists and with the team's result and goals against in it. GameStats records
  neither shots nor ice time, so there is no save percentage, and the average is per game
  (GA / GP) instead of the official GA × 60 / minutes, which is the same for whole games.
- **League standings** – the league table with team logos (a coloured shield with the
  initial when a team has no logo) and the HC Lány row highlighted. Sortable by click.
- **Homepage overview** – next game card with a countdown and both teams' recent form
  across the whole league (newest game on the left), the last result, the three games after
  the next one, mini standings and the top scorers (about 660 px, so the iframe is 670 px; a longer game detail
  opened from here scrolls inside the iframe), styled to match the dark-blue intro
  box on the club homepage. Links lead to the full article pages.
- **Schedule** – all rounds including bye weeks (shown with their Monday–Sunday
  week), moved games with the original date struck through, results with a
  win/tie/loss badge and the next game highlighted. A game in progress shows its running
  score with a pulsing LIVE badge (the period in the tooltip) instead of win/tie/loss. Clicking a result opens the game
  detail (score, logos, date and every HC Lány scorer's goals and assists) inside the same
  iframe; a game without a detail page falls back to the club's game recap.
- **Game detail** (box score) – from the public GameStats match page (see
  [Game pages and live games](#game-pages-and-live-games)): the scoring summary by period
  (time, team logo, running score, scorer and assists, HC Lány goals highlighted; overtime
  only when played), GameStats' goals by period under the score, penalties when hand-entered
  (see [Hand-entered game extras](#hand-entered-game-extras)) and "Sestavy a statistiky": both
  line-ups grouped by position with jersey number, goals, assists and points (penalty
  minutes only if GameStats ever fills them in), side by side from
  620 px, stacked below. Goalies show their goals against in the game under their name
  (`3 OG`, the opponent's score); HC Lány goalies also their per-game average over this season's
  games up to and including this one (`Ø 3,80 v sezóně`, from the second game on), counted like
  the goalie table in the scoring widget, so after the latest game both show the same number.
  Opponents get no average (only their games against HC Lány are read). Every player in the
  line-ups and in the timeline links to their public GameStats page in a new tab (opponents in
  the timeline and HC Lány players not in the roster yet via their line-up id). "GameStats" in the footer links
  to the game's own page there. A game without line-ups falls back to the "Body HC Lány" points table built
  from the player pages. A game in progress shows LIVE and the period instead of the result. Opened from the homepage overview
  it uses the overview's dark colours (`?dark`). HC Lány players in the timeline (scorer and
  assists) have small photos, so do they in the line-ups (opponents have none); names are
  shown without jersey numbers in the timeline. The timeline and the line-ups are stacked. With
  the line-ups a 9-goal game is about 890 px high at 760 px width (line-ups side by side) and
  about 1,500 px on a phone (stacked); the schedule iframe falls back to 940 px (the schedule
  stretches its rows to fill it). In the overview iframe (670 px) or for anything taller the
  detail scrolls inside its own page, unless the embed has the auto-height script (then the
  iframe takes the whole detail, see Auto-height above).

## Schedule

GitHub's own `schedule` trigger is best effort: in the first day and a half this repository
got 3 scheduled runs instead of about 60. The builds are therefore started from outside: a
cron-job.org job calls the GitHub API every 15 minutes (at :02, :17, :32 and :47,
Europe/Prague) to run the workflow, like *Run workflow* in the Actions tab.

Most of those runs stop after a quick check (`gate.mjs`, rules in `src/plan.js`): it reads only
the public GameStats schedule and the time of the last deploy (`build.json` on GitHub Pages),
without installing anything, building or deploying. The full build runs when

- a result is new or changed (so a finished game shows up within 15 minutes of being entered),
- HC Lány is playing right now (LIVE on GameStats) and the last full build is 30 minutes old
  (the running score alone does not start a build; the final result does, right away),
- the last full build is an hour old (stats, standings, club articles, game pages and other
  changes), or
- the run was started by a push, or by *Run workflow* with *force* or *refresh_games* ticked.

The log's `gate:` line says which one applied, or that the run was skipped.

- Request: `POST https://api.github.com/repos/jeschkelukas/hc-lany/actions/workflows/update.yml/dispatches`
  with the body `{"ref":"main"}` and the headers `Accept: application/vnd.github+json`,
  `X-GitHub-Api-Version: 2022-11-28` and `Authorization: Bearer <token>`; GitHub answers
  `204 No Content`.
- Token: a fine-grained personal access token limited to this repository with the single
  permission *Actions: Read and write*. It can only start workflows and read their runs, no
  code or secrets. It lives only in the cron-job.org job (failure e-mails after two failed
  calls); it expires on 25 Nov 2027, then generate a new one and paste it there. GitHub
  retires API version 2022-11-28 on 10 Mar 2028 (`Sunset` header), so when renewing the
  token also set `X-GitHub-Api-Version` to the current version.
- The workflow's own cron stays as a backup, hourly at :40, clear of the external runs. Runs
  queue instead of cancelling each other (`concurrency`), so a quick check never stops a build.

## Phones

The club website shows the widgets in fixed-height iframes, and the same height applies on
phones. So the phone layouts (iframe narrower than 600 px) drop detail instead of stacking
rows, and every widget fits its recommended iframe height from 340 px wide up:

- **Schedule** – date and time merge into one compact column (`16.11. 21:45`), team logos
  are hidden, long team names are shortened with an ellipsis, the win/tie/loss badges are
  smaller with a gap before the away team, and the "další" badge is left out (the
  highlighted row still marks the next game).
- **Standings** – the VP, R and PP columns (overtime/shootout wins, ties, overtime/shootout
  losses; OTW, T, OTL in NHL terms) are hidden.
- **Scoring and standings** – tighter cell and header padding.
- **Homepage overview** – keeps both columns; goals+assists, games played and the form
  strip are hidden.

## Data sources

- GameStats `/stats`, the overview page and `/schedule` – scoring, standings, start
  times and results. Logos and player photos are copied into the site and photos are
  shrunk to thumbnails with ImageMagick (installed in the workflow). A team without a logo on
  GameStats can get a hand-picked one in `data/images/logos-manual/` (`MANUAL_LOGOS` in
  `build.mjs`; Rynholec, cropped from a club poster).
- Club website homepage and BNB Cup category – game recaps. A recap is paired with a
  game by the score in its title (`HC Lány - <opponent> x : y`, HC Lány goals first),
  the opponent name and a publish date within 30 days after the game.
- Public GameStats player pages (`/players/<id>`, no login) – for the whole roster: photo,
  jersey number, position, games played (also for players without a point) and each
  player's goals and assists per game ("Přehled zápasů"), combined into the game detail
  pages (`zapas/<date>-<opponent>/`) that the schedule and the homepage overview link to.
- Public GameStats match pages (`/matches/<id>`, linked from the schedule) – each played or
  running game's timeline, goals by period and both line-ups with per-game stats (see
  [Game pages and live games](#game-pages-and-live-games)). No login anywhere: until
  Dec 2026 timelines and the roster came from the GameStats admin, which is no longer used
  (the secrets `GAMESTATS_EMAIL` / `GAMESTATS_PASSWORD` can be deleted).

## Network use

Visitors never contact GameStats: the widgets are static pages with the data built in. The
build itself keeps its downloads small:

- Logos and player photos are cached as thumbnails in `data/images/` (GameStats upload names
  are content hashes), so only new or changed images are downloaded.
- Player pages (about 30) are read only when something may have changed: a player's season
  line, a new result, a new player in a game's line-up, or the first build of the day (catches
  late lineup edits). Otherwise everything comes from `data/snapshot.json`.
- Game pages are read on full builds only for games up to two weeks old (a handful of small
  pages); older games come from the snapshot.
- A run without news reads just the GameStats schedule page and stops (see
  [Schedule](#schedule)). The full build, at most hourly unless a result changes, reads the
  three small GameStats pages (stats, overview, schedule) and the club website's article lists.

## Backups and safeguards

### What is backed up and where

Everything lives in the repository under `data/`, committed by the workflow itself
(commits named `data: snapshot <time>`), and only when something actually changed:

| Path | Content | Kept |
| --- | --- | --- |
| `data/snapshot.json` | Current state: HC Lány player stats (`scoring`), league table (`standings`), schedule with results (`schedule`), the roster with ids (`ROSTER` plus players found in line-ups, `rosterIds`), each roster player's public season line and photo (`roster`; goalies also the games they were listed in, `games`), every HC Lány scorer's goals and assists per game (`matchScorers`, keyed by start time), each game's public match page data (`matchGames`, keyed by the game detail slug: `url`, timeline `events`, `periods`, `lineups`, `checkedAt` = last read) and the hand-entered penalties (`matchExtras`, carried over by every build) | Always the latest |
| `data/archive/YYYY-MM-DD.json` | The same content as the day's last snapshot (Prague time) | Last 30 days in the folder |
| `data/images/logos/`, `data/images/photos/` | Team logos and player photos as small thumbnails, named after the GameStats upload | As long as GameStats uses them |

Days older than 30 are deleted from `data/archive/` but nothing is ever lost: the git
history of `data/snapshot.json` holds every state since the first build.

### Browsing and restoring

- Latest state: https://github.com/jeschkelukas/hc-lany/blob/main/data/snapshot.json
- A given day: https://github.com/jeschkelukas/hc-lany/tree/main/data/archive
- Anything older: the history of `data/snapshot.json`
  (https://github.com/jeschkelukas/hc-lany/commits/main/data/snapshot.json), or locally
  `git log -p -- data/snapshot.json`.
- To publish an older state again (for example after GameStats lost data mid-season), copy
  that version over `data/snapshot.json`, commit and push: the guards below then keep it
  until GameStats catches up.

### Safeguards

- Within one season, points, played games and recorded scorers never go down. If a fresh
  download comes back thinner than the snapshot (a GameStats glitch, an empty page), the
  build keeps the archived data for that part and logs a warning. Per game, the list with
  more recorded goals and assists wins. A new season (different league label) starts fresh.
- A player's season line with more games than HC Lány has played is a misread page: it is
  dropped (fresh or archived) and the player pages are read again. Player-page columns are
  looked up by their header (Z, G, A, B, TM, #), not by position.
- If GameStats cannot be read or parsed at all, the build fails and GitHub Pages keeps
  serving the previous version. If the club website is down, the schedule is published
  without recap links.
- The snapshot commit runs before the deploy and never blocks it; the keepalive job (which
  stops GitHub from disabling the schedule after 60 quiet days) runs after the deploy and
  may fail without affecting the widgets.
- Game detail links carry a build stamp (`?v=…`), so browsers always open the current
  detail instead of a copy GitHub Pages let them cache for 10 minutes.

## Committee page

`embeds/vybor.html` is the Výbor HC Lány article
(https://hclany.estranky.cz/clanky/vybor-hc-lany.html): one card per committee member with
a round photo, name and role. Unlike the widgets it is not built from GameStats and is
**pasted directly into the article** (editor → Source/HTML mode, replacing the whole
content), so it takes its natural height and wraps on phones.

- **Look** – the dark blue of the site's menu (`#1e3645`, `#315d7a`) with the jersey yellow
  (`#f5c518`) for the chairman and treasurer, light blue (`#4685bd`) for the members.
- **Markup** – inline styles only, because the estranky editor removes `<style>` blocks,
  and inline-block cards instead of flexbox, so they wrap even if the editor drops styles
  it does not know.
- **Photos** – members on the HC Lány roster use their GameStats photo (Aleš Lomberský,
  Radek Jirkovský). A photo for anyone else goes to `embeds/photos/` (cropped to the face
  only) and the build publishes it at `https://jeschkelukas.github.io/hc-lany/vybor/<file>`.
  Members without a photo show their initials.
- **Adding a photo** – crop it to a square around the face (no phone numbers or names from
  messenger screenshots), save it as `embeds/photos/<surname>-<name>.jpg`, replace that
  person's initials `<div>` in `vybor.html` with an `<img>` like the existing ones, push,
  and paste the updated HTML into the article again.
- The build also publishes the page itself at https://jeschkelukas.github.io/hc-lany/vybor/
  (useful as a preview, or as an iframe of about 470 px on desktop if ever needed).

## Game pages and live games

Since Dec 2026 GameStats has public match pages (`/i/bnb-cup/matches/<id>`), linked from the
date and score in its schedule. Both tabs, "Průběh" and "Sestavy a statistiky", are in the
page's HTML (the tab switch is only client-side), so `src/game.js` reads them with a plain
request:

- **Goals by period** – the period table under the score (home:away, a "PP" column for
  overtime).
- **Timeline** – every goal with its time, period, team, running score, scorer and assists.
  GameStats publishes goals only: no penalty events in any of the league's 34 games so far,
  and penalty minutes are empty in all line-ups.
- **Line-ups** – both teams by position with jersey number, player id, goals, assists and
  penalty minutes. HC Lány players missing from `ROSTER` are added to the roster from here
  after their first game, so their player page (photo, season line) is read too.

**When** – every full build reads the pages of played or running games up to two weeks old
(`gameDue` in `src/plan.js`), so corrections such as a moved assist show up within the hour;
older games are read once and kept in the snapshot (`matchGames`). A page with fewer goals
than both the score and the stored timeline is treated as a glitch and the stored one is
kept. *Run workflow* with *refresh_games* ticked re-reads every played game, also older ones.

**Live games** – a game in progress has a pulsing LIVE badge and the current period in the
GameStats schedule, and its score there is the running score. The widgets then show LIVE
instead of win/tie/loss (schedule, overview "Právě se hraje", game detail), the league form
does not count it as a result, and the quick check runs a full build every 30 minutes
(`LIVE_EVERY` in `src/plan.js`) while HC Lány is playing, so the timeline and line-ups follow
the game. The final result starts a build right away, as before.

Goals by period come from GameStats. Only for a game whose page has no period table would
hand-entered periods (`matchExtras`) be used, or else an estimate from the goal times (the 1st
period ending at 17:00 and the 2nd at 30:00, `PERIOD_ENDS` in `src/timeline.js`, fitted on the
first three games before GameStats had periods), marked in the tooltip.

Ids: HC Lány team `1a15d2bb2b08bc10a5e78` (`TEAM_ID` in `src/scoring.js`).

## Manual data

GameStats does not know everything, so a few things live in the code:

- `FIXTURES` in `src/schedule.js` – round numbers, bye weeks and originally planned
  start times for the season. Actual dates and results still come from GameStats.
- `EXHIBITIONS` in `src/schedule.js` – friendlies outside the league (e.g. Winter Classic
  in Dobříš), which GameStats does not have. They sit in the schedule by date on a light-blue
  row without a round: the date (with a map link to the venue) takes the round, date and
  time columns, the teams stay in their columns and the label sits in the result column
  until there is a score (with a text link to the club's article next to the venue when `article` is set); a date
  without a time shows the booked ice time (`ice`) or "čas upřesníme". Add the time and,
  after the game, `score` by hand. They get no game detail and count in no statistics.
- `ROSTER` in `src/scoring.js` – names and GameStats ids of the roster (GameStats has no
  public team page). New players are added automatically from the stats (scorers) and from
  game line-ups, so the list only needs editing to drop someone or to show a player who has
  not played yet.

## Hand-entered game extras

GameStats has no penalties (and, for a game without a public match page, no goals by
period), so they are typed into the `matchExtras`
section of `data/snapshot.json` (whenever they are known, also later for older games).
Every build carries that section over into the new snapshot unchanged, so it is kept in the
daily archive and git history like the rest of the data. The values are shown on the game
detail under the score, e.g. `(1:1, 1:0, 3:1)` and `Vyloučení 2:4`.

The key is the game detail slug (`<date>-<opponent>`, see the `zapas/` URLs) and the values
use the club's own notation, **HC Lány first**, at home or away; the build turns them into
home:away. It warns in the log when the periods do not add up to the final score.

```json
"matchExtras": {
  "2026-11-16-sykorice": { "penalties": "4:2" },
  "2026-12-04-rynholec": { "notes": [{ "player": "Brejník Petr", "text": "vstřelil svůj první gól v BNB Cupu. Skóroval ve 2. třetině v čase 8:46 a zvýšil na 9:1 pro Lány." }] }
}
```

`notes` are milestones (a first goal, a hat-trick, …) shown in a rounded "Zajímavost" info panel
under the score box, one panel per note. A note is plain Czech text, or `{ player, text }`: the
HC Lány player (GameStats name, "Surname First") is put in front of the text as "First Surname"
with his photo, his jersey number from the line-up and a link to his GameStats page. Periods
here are 15 minutes, so a goal at 23:46 on GameStats is in the 2nd period at 8:46.

Any field may be left out when it is not known. GameStats' own goals by period win over
hand-entered ones (the build warns when they differ; in Dec 2026 the club's report for
Kralovice had 2:1, 2:1, 0:4 where GameStats has 1:1, 3:1, 0:4, and the hand-entered periods
were removed); hand-entered periods win only over the estimate from the goal times (see
[Game pages and live games](#game-pages-and-live-games)). Pull first (`git pull --rebase`): the
workflow commits the snapshot regularly.

## Development

- Build locally: `node build.mjs` writes the widgets to `dist/`.
- Run the update now: Actions → Update stats → Run workflow.
- Add a widget: render it into its own folder with `write("<name>", html)` in
  `build.mjs`, so existing iframe URLs stay unchanged.
