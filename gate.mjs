import { appendFileSync } from "node:fs";
import { TEAM } from "./src/scoring.js";
import { SCHEDULE_SOURCE, parseSchedule } from "./src/schedule.js";
import { FULL_EVERY, LIVE_EVERY, PAGES_URL, SLACK } from "./src/plan.js";
import { loadSnapshot } from "./src/snapshot.js";

// Quick check before the build (see src/plan.js): reads only the public GameStats schedule and
// the time of the last deploy, and decides whether the full build runs. Writes full=true|false
// to the step outputs. Pushes and forced runs always build; any error here means "build".

const now = new Date();
const decide = async () => {
  if (process.env.GITHUB_EVENT_NAME === "push") return "push";
  if (process.env.FORCE === "true" || process.env.REFRESH_GAMES === "true") return "forced";
  const archive = loadSnapshot();
  if (!archive?.schedule) return "no snapshot";

  const res = await fetch(SCHEDULE_SOURCE);
  if (!res.ok) throw new Error(`schedule returned ${res.status}`);
  const fresh = parseSchedule(await res.text(), TEAM);
  if (!fresh) throw new Error("schedule not parsed");
  if (fresh.league !== archive.schedule.league) return "new season";

  const key = (m) => `${m.kickoff}|${m.home}|${m.away}`;
  const known = new Map(archive.schedule.matches.map((m) => [key(m), m]));
  // A final result (new, changed, or a game that was live last time) builds right away; the
  // running score of a live game does not (see LIVE_EVERY below).
  const changed = fresh.matches.find((m) => m.score && !m.live
    && (JSON.stringify(m.score) !== JSON.stringify(known.get(key(m))?.score ?? null) || known.get(key(m))?.live));
  if (changed) return `result ${changed.home} – ${changed.away} ${changed.score.join(":")}`;
  // A game moved to another date or time (or a new game added) changes the schedule right away too.
  const moved = fresh.matches.find((m) => !known.has(key(m)));
  if (moved) return `schedule ${moved.home} – ${moved.away} ${moved.kickoff}`;

  const stamp = await fetch(`${PAGES_URL}/build.json?t=${now.getTime()}`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (!stamp?.builtAt) return "last build unknown";
  const age = now - new Date(stamp.builtAt);
  const live = fresh.matches.find((m) => m.live);
  if (live && age >= LIVE_EVERY - SLACK) return `live ${live.home} – ${live.away}, last full build ${Math.round(age / 60_000)} min ago`;
  if (age >= FULL_EVERY - SLACK) return `last full build ${Math.round(age / 60_000)} min ago`;
  console.log(`gate: nothing new, last full build ${Math.round(age / 60_000)} min ago, skipping`);
  return null;
};

const reason = await decide().catch((error) => `check failed (${error.message})`);
if (reason) console.log(`gate: full build (${reason})`);
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `full=${reason ? "true" : "false"}\n`);
