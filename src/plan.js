// How often the expensive parts run. Every trigger (cron-job.org) first does a quick check
// (gate.mjs: the public schedule plus the time of the last deploy); the full build runs only
// when a result is new or changed, a game moved to another date or time, the last full build is
// older than FULL_EVERY, or HC Lány is playing right now and the last full build is older than
// LIVE_EVERY.

export const PAGES_URL = "https://jeschkelukas.github.io/hc-lany";
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
export const FULL_EVERY = HOUR;
export const LIVE_EVERY = 30 * MINUTE;
// Runs start a few minutes late; without the slack an hourly step would slip to every other run.
export const SLACK = 5 * MINUTE;

// Kick-off times are Prague local time (the season is in winter, CET).
export const kickoffDate = (m) => new Date(`${m.kickoff.replace(" ", "T")}:00+01:00`);

// A played (or running) game's public match page is read on every full build while the game is
// up to two weeks old, so late corrections (e.g. assists) show up within the hour; older games
// are read once and then kept from the snapshot.
export const GAME_REFRESH_DAYS = 14;
export const gameDue = (m, entry, now) => !entry || now - kickoffDate(m) <= GAME_REFRESH_DAYS * DAY;
