import { GAMESTATS, TEAM, decode, stripTags } from "./page.js";
import { parsePlayerMatches } from "./matches.js";

// Public GameStats player pages (no login): photo, jersey number, position, the season line
// (games, goals, assists, points, penalty minutes) and the per-game overview. They are the only
// public source of games played and photos for players without a point.

const CONCURRENCY = 4;

// The season table has one row per season, competition and team, with columns looked up by their
// header (since 2026-12 it starts with Sezóna, Soutěž, Tým, # before Z G A B TM; reading cells by
// position turned "2026/27" into 2026 games). The newest season's HC Lány row is used.
const parseSeason = (html) => {
  const table = html.split("Sezónní statistiky")[1]?.split("</table>")[0] ?? "";
  const head = [...(table.match(/<thead>([\s\S]*?)<\/thead>/)?.[1] ?? "").matchAll(/<th[^>]*>([\s\S]*?)<\/th>/g)]
    .map((m) => stripTags(m[1]).trim());
  const col = (label) => head.indexOf(label);
  const rows = [...(table.split("<tbody>")[1] ?? "").matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/g)]
    .map(([, row]) => [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => stripTags(m[1]).trim()));
  if (col("Z") < 0) throw new Error("player page: season table without a Z column");
  const ours = rows.filter((r) => col("Tým") < 0 || r[col("Tým")] === TEAM);
  const newest = ours.sort((x, y) => (y[col("Sezóna")] ?? "").localeCompare(x[col("Sezóna")] ?? ""))[0] ?? [];
  const num = (label) => Number.parseInt(newest[col(label)] ?? "", 10) || 0;
  return { number: num("#") || null, gp: num("Z"), g: num("G"), a: num("A"), pts: num("B"), pim: num("TM") };
};

export const parsePlayerPage = (html) => {
  const photo = html.match(/<img src="(\/uploads\/players\/[^"]+)"/);
  const badge = html.match(/<span class="badge[^"]*">#(\d+)<\/span>/);
  const position = html.match(/<h1[^>]*>[^<]*<\/h1>\s*<p class="mb-0 text-secondary">([^<·]+)/);
  const { number, gp, g, a, pts, pim } = parseSeason(html);
  return {
    photoUrl: photo ? new URL(decode(photo[1]), GAMESTATS).href : null,
    number: number ?? (badge ? Number(badge[1]) : null),
    position: position ? decode(position[1]).trim() : null,
    gp, g, a, pts, pim,
    matches: parsePlayerMatches(html),
  };
};

// Fetches the pages a few at a time; a failed page leaves that player out (the caller then
// keeps the archived values for them).
export const fetchPlayerPages = async (players) => {
  const pages = new Map();
  for (let i = 0; i < players.length; i += CONCURRENCY) {
    await Promise.all(players.slice(i, i + CONCURRENCY).map(async (p) => {
      try {
        const res = await fetch(p.url);
        if (!res.ok) throw new Error(String(res.status));
        pages.set(p.name, parsePlayerPage(await res.text()));
      } catch (error) {
        console.warn(`Player page for ${p.name} failed (${error.message})`);
      }
    }));
  }
  return pages;
};
