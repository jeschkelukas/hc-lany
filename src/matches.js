import { AUTO_HEIGHT, GAMESTATS, TEAM, cellsOf, escapeHtml, formatTime, placeholderLogo, rowsOf, slug, stripTags } from "./page.js";
import { SCHEDULE_SOURCE, formatKickoff } from "./schedule.js";
import { renderTimeline } from "./timeline.js";

// Every player page lists the matches the player scored in ("Přehled zápasů"). Collecting those
// rows for all HC Lány scorers rebuilds who scored what in each match: the goalies' games and the
// game detail's points table when the public match page (game.js) has no line-ups.

const CONCURRENCY = 4;

const toKey = (text) => {
  const m = text.match(/(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})\s+(\d{1,2}):(\d{2})/);
  if (!m) return null;
  const [, d, mo, y, h, mi] = m;
  return `${y}-${mo.padStart(2, "0")}-${d.padStart(2, "0")} ${h.padStart(2, "0")}:${mi}`;
};

export const parsePlayerMatches = (html) => {
  const section = html.split("Přehled zápasů")[1]?.split("</table>")[0] ?? "";
  return rowsOf(section).flatMap((row) => {
    const c = cellsOf(row);
    if (c.length < 6) return [];
    const kickoff = toKey(stripTags(c[0]));
    if (!kickoff) return [];
    const num = (i) => Number.parseInt(stripTags(c[i]), 10) || 0;
    return [{ kickoff, opponent: stripTags(c[1]).replace(/^@\s*/, ""), g: num(3), a: num(4), pts: num(5) }];
  });
};

// Fetches player pages a few at a time; a failed page only drops that player's match rows.
export const fetchPlayerMatches = async (players) => {
  const results = [];
  for (let i = 0; i < players.length; i += CONCURRENCY) {
    const batch = players.slice(i, i + CONCURRENCY);
    results.push(...await Promise.all(batch.map(async (p) => {
      try {
        const res = await fetch(p.url);
        if (!res.ok) throw new Error(String(res.status));
        return { name: p.name, matches: parsePlayerMatches(await res.text()) };
      } catch (error) {
        console.warn(`Player page for ${p.name} failed (${error.message})`);
        return { name: p.name, matches: [] };
      }
    })));
  }
  return results;
};

// Rebuilds per-player match rows from the archived snapshot (kick-off -> scorers).
export const playerMatchesFromArchive = (matchScorers, names) => {
  const byName = new Map([...names].map((n) => [n, []]));
  for (const [kickoff, list] of Object.entries(matchScorers ?? {})) {
    for (const s of list) byName.get(s.name)?.push({ kickoff, g: s.g, a: s.a, pts: s.pts });
  }
  return [...byName].map(([name, matches]) => ({ name, matches }));
};

export const matchSlug = (r) => `${r.kickoff.slice(0, 10)}-${slug(r.home === TEAM ? r.away : r.home)}`;

// Map of kick-off -> HC Lány scorers in that match, best first.
export const scorersByMatch = (playerMatches) => {
  const byKickoff = new Map();
  for (const { name, matches } of playerMatches) {
    for (const m of matches) {
      if (m.pts === 0) continue;
      byKickoff.set(m.kickoff, [...(byKickoff.get(m.kickoff) ?? []), { name, g: m.g, a: m.a, pts: m.pts }]);
    }
  }
  for (const list of byKickoff.values()) {
    list.sort((x, y) => y.pts - x.pts || y.g - x.g || x.name.localeCompare(y.name, "cs"));
  }
  return byKickoff;
};

const resultOf = (r) => {
  if (r.live) return { cls: "live", text: `LIVE${r.note ? ` · ${r.note}` : ""}` };
  const ours = r.home === TEAM ? r.score[0] - r.score[1] : r.score[1] - r.score[0];
  if (ours > 0) return { cls: "w", text: "Výhra" };
  if (ours < 0) return { cls: "l", text: "Prohra" };
  return { cls: "d", text: "Remíza" };
};

const logo = (name, logos) => {
  const file = logos.get(name);
  return file ? `<img class="logo" src="../../logos/${escapeHtml(file)}" alt="">` : `<span class="logo">${placeholderLogo(name)}</span>`;
};

// Period scores and penalties under the score, home:away like the score itself.
const extrasLines = (extras) => {
  if (!extras) return "";
  const periods = extras.periods.length ? `<span class="periods" title="${extras.estimated ? "Třetiny (odhad podle časů gólů)" : "Třetiny"}">(${extras.periods.map(([h, a]) => `${h}:${a}`).join(", ")})</span>` : "";
  const penalties = extras.penalties ? `<span class="pen">Vyloučení ${extras.penalties[0]}:${extras.penalties[1]}</span>` : "";
  return periods + penalties;
};

// Hand-entered milestones (extras.js) as an info panel under the score box. A note with a player
// starts with his photo, "First Surname" (GameStats has "Surname First"), linked to his GameStats
// page, and his jersey number from the line-up.
const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z" fill="currentColor"/></svg>';
const notesHtml = (notes, { lineup, playerUrls, photos }) => notes.map((n) => {
  let who = "";
  if (n.player) {
    const [surname, ...first] = n.player.split(" ");
    const shown = [...first, surname].join(" ");
    const url = playerUrls.get(n.player);
    const number = lineup?.players.find((p) => p.name === n.player)?.number;
    const file = photos.get(n.player);
    const face = file ? `<img class="fact-face" src="../../photos/${escapeHtml(file)}" alt="">` : "";
    const name = url ? `<a href="${escapeHtml(url)}" target="_blank" rel="noopener">${escapeHtml(shown)}</a>` : escapeHtml(shown);
    who = `${face}<b class="fact-who">${name}${number ? ` <span class="fact-num">#${escapeHtml(number)}</span>` : ""}</b> `;
  }
  return `<aside class="fact"><div class="fact-label">${STAR}Zajímavost</div><p class="fact-body">${who}${escapeHtml(n.text)}</p></aside>`;
}).join("");

const GOALIE = "Brankář";
const decimal = (x) => x.toFixed(2).replace(".", ",");

// Goals against for every goalie in this game's line-ups: the opponent's score (no team has listed
// two goalies so far; if one does, both get the team's goals against, as in the scoring widget).
// HC Lány goalies also get their per-game average over this season's games up to this one, counted
// the same way as the goalie table in the scoring widget (buildGoalies), so after the latest game
// it matches that table. Opponents' other games are not read, so they get no average.
const goalieStats = (round, lineups, season) => {
  const gaOf = (r, team) => (team === r.home ? r.score[1] : r.score[0]);
  const stats = new Map();
  for (const lineup of lineups) {
    for (const p of lineup.players.filter((x) => x.position === GOALIE)) {
      const stat = { ga: gaOf(round, lineup.team) };
      if (lineup.team === TEAM) {
        const games = season.filter((g) => g.round.kickoff <= round.kickoff && g.lineups
          .some((l) => l.team === TEAM && l.players.some((x) => x.position === GOALIE && x.name === p.name)));
        if (games.length > 1) stat.avg = games.reduce((sum, g) => sum + gaOf(g.round, TEAM), 0) / games.length;
        stat.gp = games.length;
      }
      stats.set(`${lineup.team}|${p.name}`, stat);
    }
  }
  return stats;
};

const goalieNote = (stat) => {
  if (!stat) return "";
  const avg = stat.avg === undefined ? "" : ` · Ø ${decimal(stat.avg)} v sezóně`;
  const title = `Obdržené góly v tomto zápase${stat.avg === undefined ? "" : `; průměr na zápas za ${stat.gp} zápasů sezóny do tohoto včetně`}`;
  return `<small class="gk" title="${escapeHtml(title)}">${stat.ga} OG${avg}</small>`;
};

// Both line-ups from the public match page, home first like the score, grouped by position as on
// GameStats: jersey number, player, goals, assists, points (zeros left blank) and penalty minutes
// only when GameStats has any. Goalies show their goals against (goalieStats). Every name links to
// the player's public GameStats page (new tab); HC Lány players have their photo.
const lineupsHtml = (lineups, { logos, photos, playerUrls, goalies }) => {
  const showPim = lineups.some((l) => l.players.some((p) => p.pim));
  const cols = showPim ? 6 : 5;
  const blank = (n) => (n ? String(n) : "");
  const team = (lineup) => {
    const us = lineup.team === TEAM;
    let position = null;
    const rows = lineup.players.map((p) => {
      const head = p.position && p.position !== position ? `<tr class="pos"><td colspan="${cols}">${escapeHtml(p.position)}</td></tr>` : "";
      position = p.position;
      const url = (us && playerUrls.get(p.name)) || (p.id ? `${GAMESTATS}/players/${p.id}` : null);
      const file = us ? photos.get(p.name) : null;
      const face = us ? (file ? `<img class="face" src="../../photos/${escapeHtml(file)}" alt="">` : PHOTO_PLACEHOLDER) : "";
      const name = url ? `<a href="${escapeHtml(url)}" target="_blank" rel="noopener">${escapeHtml(p.name)}</a>` : escapeHtml(p.name);
      const pts = p.g + p.a;
      const note = p.position === GOALIE ? goalieNote(goalies.get(`${lineup.team}|${p.name}`)) : "";
      const who = note ? `<span class="who">${name}${note}</span>` : name;
      return `${head}<tr><td class="num">${escapeHtml(p.number)}</td><td><span class="player">${face}${who}</span></td><td class="n">${blank(p.g)}</td><td class="n">${blank(p.a)}</td><td class="n pts">${blank(pts)}</td>${showPim ? `<td class="n">${blank(p.pim)}</td>` : ""}</tr>`;
    }).join("");
    return `<div class="lineup${us ? " us" : ""}"><h3>${smallLogo(lineup.team, logos)}${escapeHtml(lineup.team)}</h3>
<table class="lu"><thead><tr><th class="num">#</th><th>Hráč</th><th class="n">G</th><th class="n">A</th><th class="n">B</th>${showPim ? '<th class="n">TM</th>' : ""}</tr></thead><tbody>${rows}</tbody></table></div>`;
  };
  return `<section><h2>Sestavy a statistiky</h2><div class="lineups">${lineups.map(team).join("")}</div></section>`;
};

const smallLogo = (name, logos) => {
  const file = logos.get(name);
  return file ? `<img class="lu-logo" src="../../logos/${escapeHtml(file)}" alt="">` : `<span class="lu-logo">${placeholderLogo(name)}</span>`;
};

const PHOTO_PLACEHOLDER = '<svg class="face" viewBox="0 0 24 32" aria-hidden="true"><rect width="24" height="32" rx="3" fill="var(--ph-bg)"/><circle cx="12" cy="12" r="5" fill="var(--ph-fg)"/><path d="M3 32c0-6 4-10 9-10s9 4 9 10z" fill="var(--ph-fg)"/></svg>';

export const renderMatch = ({ round, scorers, extras, notes = [], timeline, lineups = [], season = [], gameUrl = null, logos, photos, playerUrls = new Map(), league, scheduleUrl, updatedAt }) => {
  const when = formatKickoff(round.kickoff);
  const res = resultOf(round);
  const ourGoals = round.home === TEAM ? round.score[0] : round.score[1];
  const ourLineup = lineups.find((l) => l.team === TEAM);
  const listedGoals = (ourLineup?.players ?? scorers).reduce((sum, s) => sum + s.g, 0);
  const side = (name) => `<div class="side${name === TEAM ? " us" : ""}">${logo(name, logos)}<span>${escapeHtml(name)}</span></div>`;
  const rows = scorers.map((s) => {
    const file = photos.get(s.name);
    const face = file ? `<img class="face" src="../../photos/${escapeHtml(file)}" alt="">` : PHOTO_PLACEHOLDER;
    const url = playerUrls.get(s.name);
    const name = url ? `<a href="${escapeHtml(url)}" target="_blank" rel="noopener">${escapeHtml(s.name)}</a>` : escapeHtml(s.name);
    return `<tr><td><span class="player">${face}${name}</span></td><td class="n">${s.g}</td><td class="n">${s.a}</td><td class="n pts">${s.pts}</td></tr>`;
  }).join("");
  // HC Lány players missing from playerUrls (e.g. a first game) still link via their line-up id.
  const ourUrls = new Map([
    ...(ourLineup?.players ?? []).filter((p) => p.id).map((p) => [p.name, `${GAMESTATS}/players/${p.id}`]),
    ...playerUrls,
  ]);
  const opponentUrls = new Map(lineups.filter((l) => l.team !== TEAM).flatMap((l) => l.players)
    .filter((p) => p.id).map((p) => [p.name, `${GAMESTATS}/players/${p.id}`]));
  const timelineHtml = timeline ? renderTimeline({ round, events: timeline, handPeriods: extras?.estimated ? null : extras?.periods, logos, playerUrls: ourUrls, opponentUrls, photos }) : "";
  const missing = listedGoals < ourGoals
    ? `<p class="note">GameStats zatím nemá u ${ourGoals - listedGoals === 1 ? "1 gólu" : `${ourGoals - listedGoals} gólů`} HC Lány zapsaného střelce.</p>`
    : "";

  return `<!doctype html>
<html lang="cs"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(`${round.home} ${round.score[0]}:${round.score[1]} ${round.away}`)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Oswald:wght@500;600;700&display=swap">
<script>if (/(^|[?&])dark\\b/.test(location.search)) document.documentElement.classList.add("dark");</script>
<style>
  :root {
    --bg: #fff; --card: #f6f8fa; --line: #dfe4ea; --fg: #1b2430; --dim: #6b7684; --accent: #1f4fa3;
    --hl: #1f4fa3; --win: #2e7d4f; --draw: #6b7684; --loss: #c8202f; --ph-bg: #dfe4ea; --ph-fg: #a9b4c0; --fact-bg: #eef3fb;
    --display: "Oswald", "Arial Narrow", Impact, sans-serif;
  }
  /* Opened from the dark homepage overview (?dark): match its dark-blue box. */
  html.dark { --bg: #1e3645; --card: #254252; --line: rgba(255,255,255,.09); --fg: #eef3f7; --dim: #9db2c1; --accent: #f5c518; --hl: #f5c518; --ph-bg: #36556a; --ph-fg: #6f8ba0; --fact-bg: rgba(245,197,24,.1); }
  * { box-sizing: border-box; }
  /* The detail opens inside fixed-height iframes with scrolling="no" (schedule 940 px, overview
     670 px); the body is its own scroll container, so a long timeline still scrolls. With the
     auto-height embed (html.auto, see AUTO_HEIGHT in page.js) the iframe takes the whole detail. */
  html { height: 100%; overflow: hidden; }
  body { margin: 0; padding: 8px; height: 100%; overflow-y: auto; background: var(--bg); color: var(--fg); font: 14px/1.4 Verdana, Arial, sans-serif; }
  html.auto, html.auto body { height: auto; overflow: visible; }
  a { color: var(--accent); }
  .player a, .tl-who a { color: inherit; text-decoration: none; }
  .player a:hover, .tl-who a:hover { color: var(--accent); text-decoration: underline; }
  .top { display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; font-size: 12px; }
  .back { font: 600 12px/1 var(--display); letter-spacing: .08em; text-transform: uppercase; text-decoration: none; }
  .back:hover { text-decoration: underline; }
  .meta { color: var(--dim); }
  .hero { background: var(--card); border: 1px solid var(--line); border-top: 3px solid var(--hl); border-radius: 8px; padding: 8px 12px 10px; }
  .label { display: flex; justify-content: space-between; align-items: center; font: 600 12px/1 var(--display); letter-spacing: .1em; text-transform: uppercase; color: var(--hl); margin-bottom: 6px; }
  .match { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 8px; }
  .side { display: flex; flex-direction: column; align-items: center; gap: 4px; text-align: center; font: 600 16px/1.1 var(--display); letter-spacing: .02em; text-transform: uppercase; }
  .side.us span { color: var(--hl); }
  .logo, .logo svg { width: 42px; height: 42px; object-fit: contain; display: block; }
  .score { display: flex; flex-direction: column; align-items: center; gap: 6px; }
  .score b { font: 700 36px/1 var(--display); letter-spacing: .02em; font-variant-numeric: tabular-nums; }
  .score { gap: 3px; }
  .periods { font: 600 14px/1.1 var(--display); letter-spacing: .04em; color: var(--fg); white-space: nowrap; font-variant-numeric: tabular-nums; }
  .pen { font-size: 11px; color: var(--dim); white-space: nowrap; }
  .pill { display: inline-block; padding: 2px 8px; border-radius: 4px; color: #fff; font: 700 12px/1.3 var(--display); letter-spacing: .06em; text-transform: uppercase; }
  .pill.w { background: var(--win); } .pill.d { background: var(--draw); } .pill.l { background: var(--loss); }
  .pill.live { background: #e0362c; letter-spacing: .04em; animation: live 1.6s ease-in-out infinite; }
  @keyframes live { 50% { opacity: .55; } }
  h2 { font: 600 13px/1 var(--display); letter-spacing: .1em; text-transform: uppercase; color: var(--hl); margin: 28px 0 10px; }
  .hero + h2, .hero + section h2 { margin-top: 18px; }
  /* Hand-entered milestone ("Petr Brejník vstřelil svůj první gól…"): a rounded info panel. */
  .fact { margin: 12px 0 0; padding: 10px 14px 12px; background: var(--fact-bg); border: 1px solid var(--hl); border-radius: 12px; }
  .fact-label { display: flex; align-items: center; gap: 6px; font: 600 12px/1 var(--display); letter-spacing: .1em; text-transform: uppercase; color: var(--hl); margin-bottom: 6px; }
  .fact-label svg { width: 16px; height: 16px; flex: 0 0 16px; }
  .fact-body { margin: 0; font-size: 16px; line-height: 1.45; overflow: hidden; }
  .fact-face { float: left; width: 33px; height: 44px; object-fit: cover; border-radius: 4px; margin: 2px 10px 0 0; }
  .fact-who { font: 600 18px/1.2 var(--display); letter-spacing: .02em; }
  .fact-who a { color: var(--hl); text-decoration: none; }
  .fact-who a:hover { text-decoration: underline; }
  .fact-num { color: var(--dim); font-weight: 500; }
  table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
  th { font-size: 11px; color: var(--dim); font-weight: normal; text-align: left; padding: 2px 6px; border-bottom: 2px solid var(--hl); }
  td { padding: 1px 6px; border-bottom: 1px solid var(--line); white-space: nowrap; }
  .n { text-align: right; width: 3em; }
  .pts { font: 700 17px/1 var(--display); color: var(--hl); }
  .player { display: flex; align-items: center; gap: 8px; }
  .face { width: 21px; height: 28px; object-fit: cover; border-radius: 3px; display: block; flex: 0 0 21px; }
  .pts-table td { font-size: 15px; line-height: 1.3; padding-top: 2px; padding-bottom: 2px; }
  .empty, .note { color: var(--dim); margin: 6px 0; font-size: 12px; }
  h3 { font: 600 11px/1 var(--display); letter-spacing: .1em; text-transform: uppercase; color: var(--dim); margin: 12px 0 3px; }
  .tl { list-style: none; margin: 0; padding: 0; }
  .tl li { display: flex; align-items: center; gap: 8px; padding: 2px 6px; min-height: 28px; font-size: 15px; line-height: 1.3; border-bottom: 1px solid var(--line); border-left: 3px solid transparent; }
  .tl li.us { border-left-color: var(--hl); }
  .tl li.us .tl-score { color: var(--hl); }
  .tl-time { color: var(--dim); font-size: 13px; font-variant-numeric: tabular-nums; width: 3.2em; flex: 0 0 auto; }
  .tl-logo, .tl-logo svg { width: 22px; height: 22px; object-fit: contain; display: block; flex: 0 0 22px; }
  .tl-score { font: 700 17px/1 var(--display); font-variant-numeric: tabular-nums; width: 2.6em; flex: 0 0 auto; text-align: center; }
  .tl-who { min-width: 0; }
  .tl-face { display: inline-block; width: 15px; height: 20px; object-fit: cover; border-radius: 2px; vertical-align: middle; margin-right: 4px; }
  .tl-ast { color: var(--dim); font-size: 13px; }
  .tl-none { color: var(--dim); font-size: 12px; }
  .lineups { display: grid; grid-template-columns: 1fr; gap: 18px 20px; }
  @media (min-width: 620px) { .lineups { grid-template-columns: 1fr 1fr; } }
  .lineup h3 { display: flex; align-items: center; gap: 6px; font-size: 13px; color: var(--fg); margin: 0 0 4px; }
  .lineup.us h3 { color: var(--hl); }
  .lu-logo, .lu-logo svg { width: 18px; height: 18px; object-fit: contain; display: block; flex: 0 0 18px; }
  .lu td { font-size: 14px; line-height: 1.3; padding-top: 1px; padding-bottom: 1px; }
  .lu td.num, .lu th.num { width: 2.2em; text-align: right; color: var(--dim); padding-right: 4px; }
  .lu .n { width: 2.2em; }
  .lu tr.pos td { font: 600 10px/1 var(--display); letter-spacing: .1em; text-transform: uppercase; color: var(--dim); padding: 6px 6px 2px; border-bottom: 0; }
  .lu .pts { font-size: 15px; }
  .lu .face { width: 18px; height: 24px; flex: 0 0 18px; }
  .player a, .lu a { color: inherit; text-decoration: none; }
  .lu a:hover { color: var(--accent); text-decoration: underline; }
  .who { display: flex; flex-direction: column; line-height: 1.2; }
  .gk { color: var(--dim); font-size: 11px; }
  .foot { display: flex; justify-content: space-between; gap: 8px; flex-wrap: wrap; margin-top: 8px; font-size: 11px; color: var(--dim); }
  .foot a { font: 600 12px/1 var(--display); letter-spacing: .08em; text-transform: uppercase; text-decoration: none; }
  .foot a.src { font: inherit; letter-spacing: 0; text-transform: none; text-decoration: underline; text-underline-offset: 2px; }
  @media (max-width: 480px) {
    .side { font-size: 13px; }
    .logo, .logo svg { width: 44px; height: 44px; }
    .score b { font-size: 36px; }
    .meta { display: none; }
    .tl-who { font-size: 13px; }
    .tl-ast { font-size: 11px; }
  }
</style></head><body>
<div class="top"><a class="back" href="${escapeHtml(scheduleUrl)}" onclick="if (history.length > 1) { history.back(); return false; }">← Zpět</a><span class="meta">${escapeHtml(league)}</span></div>
<section class="hero">
  <div class="label"><span>${round.round ? `${round.round}. kolo · ` : ""}${escapeHtml(when.day)} · ${escapeHtml(when.time)}</span><span class="pill ${res.cls}">${escapeHtml(res.text)}</span></div>
  <div class="match">${side(round.home)}<div class="score"><b>${round.score[0]}:${round.score[1]}</b>${extrasLines(extras)}</div>${side(round.away)}</div>
</section>
${notesHtml(notes, { lineup: ourLineup, playerUrls: ourUrls, photos })}
${timelineHtml}${lineups.length === 2 ? `${lineupsHtml(lineups, { logos, photos, playerUrls: ourUrls, goalies: goalieStats(round, lineups, season) })}${missing}` : `<section>
<h2>Body ${escapeHtml(TEAM)}</h2>
${scorers.length ? `<table class="pts-table"><thead><tr><th>Hráč</th><th class="n">G</th><th class="n">A</th><th class="n">B</th></tr></thead><tbody>${rows}</tbody></table>` : '<p class="empty">V tomto zápase nemá žádný hráč HC Lány zapsaný bod.</p>'}
${missing}</section>`}
<div class="foot"><span>Zdroj: <a class="src" href="${escapeHtml(gameUrl ?? SCHEDULE_SOURCE)}" target="_blank" rel="noopener">GameStats</a> · aktualizováno ${formatTime(updatedAt)}</span></div>
${AUTO_HEIGHT}
</body></html>`;
};
