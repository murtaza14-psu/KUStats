import * as SQLite from 'expo-sqlite';
import * as Crypto from 'expo-crypto';
import { FIXTURES, FIXTURES_VERSION } from './data/fixtures';
import type { CardType, EventType, GoalType, Match, MatchEvent, MatchResult, MatchStatus, Player } from './types';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = SQLite.openDatabaseAsync('matchstats.db');
  }
  return dbPromise;
}

export function newId(): string {
  return Crypto.randomUUID();
}

function now(): number {
  return Date.now();
}

async function ensureColumn(
  db: SQLite.SQLiteDatabase,
  table: string,
  column: string,
  ddl: string
): Promise<void> {
  try {
    await db.execAsync(`ALTER TABLE ${table} ADD COLUMN ${column} ${ddl}`);
  } catch {
    // column already exists; ignore
  }
}

export async function initDb(): Promise<void> {
  const db = await getDb();
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS matches (
      id TEXT PRIMARY KEY NOT NULL,
      match_no INTEGER NOT NULL,
      team1 TEXT NOT NULL,
      team2 TEXT NOT NULL,
      scheduled TEXT,
      status TEXT NOT NULL,
      kickoff_at INTEGER,
      second_half_at INTEGER,
      half INTEGER NOT NULL DEFAULT 1,
      clock_running INTEGER NOT NULL DEFAULT 0,
      clock_started_at INTEGER,
      clock_offset_ms INTEGER NOT NULL DEFAULT 0,
      team1_score INTEGER NOT NULL DEFAULT 0,
      team2_score INTEGER NOT NULL DEFAULT 0,
      result TEXT,
      is_custom INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      synced INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS players (
      id TEXT PRIMARY KEY NOT NULL,
      team_name TEXT NOT NULL,
      name TEXT NOT NULL,
      jersey INTEGER NOT NULL,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS events (
      id TEXT PRIMARY KEY NOT NULL,
      match_id TEXT NOT NULL,
      team INTEGER NOT NULL,
      event_type TEXT NOT NULL,
      minute INTEGER,
      half INTEGER NOT NULL,
      player_name TEXT,
      player_jersey INTEGER,
      assist_name TEXT,
      assist_jersey INTEGER,
      goal_type TEXT,
      card_type TEXT,
      x REAL,
      y REAL,
      assist_x REAL,
      assist_y REAL,
      annotated INTEGER NOT NULL DEFAULT 0,
      deleted INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      synced INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS idx_events_match ON events(match_id);
    CREATE TABLE IF NOT EXISTS meta (
      key TEXT PRIMARY KEY NOT NULL,
      value TEXT NOT NULL
    );
  `);
  // Migrate existing databases created before the clock columns existed.
  await ensureColumn(db, 'matches', 'half', 'INTEGER NOT NULL DEFAULT 1');
  await ensureColumn(db, 'matches', 'clock_running', 'INTEGER NOT NULL DEFAULT 0');
  await ensureColumn(db, 'matches', 'clock_started_at', 'INTEGER');
  await ensureColumn(db, 'matches', 'clock_offset_ms', 'INTEGER NOT NULL DEFAULT 0');
  await seedFixtures(db);
}

async function seedFixtures(db: SQLite.SQLiteDatabase): Promise<void> {
  const row = await db.getFirstAsync<{ value: string }>(
    `SELECT value FROM meta WHERE key = 'fixtures_version'`
  );
  const storedVersion = row ? parseInt(row.value, 10) : 0;
  if (storedVersion >= FIXTURES_VERSION) return;

  const t = now();
  await db.withTransactionAsync(async () => {
    for (const f of FIXTURES) {
      const existing = await db.getFirstAsync<Match>(
        `SELECT * FROM matches WHERE match_no = ? AND is_custom = 0`,
        [f.match_no]
      );
      if (!existing) {
        await db.runAsync(
          `INSERT INTO matches (id, match_no, team1, team2, scheduled, status, kickoff_at, second_half_at, team1_score, team2_score, result, is_custom, created_at, updated_at, synced)
           VALUES (?, ?, ?, ?, ?, 'not_started', NULL, NULL, 0, 0, NULL, 0, ?, ?, 0)`,
          [newId(), f.match_no, f.team1, f.team2, f.scheduled, t, t]
        );
      } else if (existing.status === 'not_started') {
        // Safe to correct: nothing has been recorded for this match yet.
        await db.runAsync(
          `UPDATE matches SET team1 = ?, team2 = ?, scheduled = ?, updated_at = ?, synced = 0 WHERE id = ?`,
          [f.team1, f.team2, f.scheduled, t, existing.id]
        );
      }
      // If the match is already in_progress or finished, leave it untouched
      // even if the fixture data changed — it may already have recorded events.
    }
    await db.runAsync(
      `INSERT OR REPLACE INTO meta (key, value) VALUES ('fixtures_version', ?)`,
      [String(FIXTURES_VERSION)]
    );
  });
}

// ---------- Matches ----------

export async function getMatches(): Promise<Match[]> {
  const db = await getDb();
  return db.getAllAsync<Match>(`SELECT * FROM matches ORDER BY match_no ASC`);
}

export async function getMatch(id: string): Promise<Match | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<Match>(`SELECT * FROM matches WHERE id = ?`, [id]);
  return row ?? null;
}

export async function addCustomFixture(
  team1: string,
  team2: string,
  scheduled: string | null
): Promise<Match> {
  const db = await getDb();
  const maxRow = await db.getFirstAsync<{ m: number | null }>(
    `SELECT MAX(match_no) as m FROM matches`
  );
  const matchNo = (maxRow?.m ?? 0) + 1;
  const t = now();
  const id = newId();
  await db.runAsync(
    `INSERT INTO matches (id, match_no, team1, team2, scheduled, status, kickoff_at, second_half_at, team1_score, team2_score, result, is_custom, created_at, updated_at, synced)
     VALUES (?, ?, ?, ?, ?, 'not_started', NULL, NULL, 0, 0, NULL, 1, ?, ?, 0)`,
    [id, matchNo, team1, team2, scheduled, t, t]
  );
  return (await getMatch(id))!;
}

export async function setMatchStatus(id: string, status: MatchStatus): Promise<void> {
  const db = await getDb();
  await db.runAsync(`UPDATE matches SET status = ?, updated_at = ?, synced = 0 WHERE id = ?`, [
    status,
    now(),
    id,
  ]);
}

export async function startMatch(id: string): Promise<void> {
  await setMatchStatus(id, 'in_progress');
}

export async function reopenMatch(id: string): Promise<void> {
  await setMatchStatus(id, 'in_progress');
}

// Resets a match all the way back to "not_started": clears kickoff/half
// timestamps, scores and result, and soft-deletes every recorded event
// (so the deletions still sync). Used for testing / starting a match over.
export async function resetMatch(id: string): Promise<void> {
  const db = await getDb();
  const t = now();
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE events SET deleted = 1, updated_at = ?, synced = 0 WHERE match_id = ? AND deleted = 0`,
      [t, id]
    );
    await db.runAsync(
      `UPDATE matches SET status = 'not_started', kickoff_at = NULL, second_half_at = NULL, half = 1, clock_running = 0, clock_started_at = NULL, clock_offset_ms = 0, team1_score = 0, team2_score = 0, result = NULL, updated_at = ?, synced = 0 WHERE id = ?`,
      [t, id]
    );
  });
}

// ---------- Match clock ----------
// The clock tracks actual playing time: `clock_offset_ms` is the accumulated
// playing time for the current half while paused/stopped, and while running
// the live elapsed time is clock_offset_ms + (now - clock_started_at). This
// keeps recorded minutes accurate across pauses (half-time, stoppages, etc).

export function getElapsedMs(match: Match, atTime: number = now()): number {
  let ms = match.clock_offset_ms ?? 0;
  if (match.clock_running && match.clock_started_at) {
    ms += atTime - match.clock_started_at;
  }
  return ms;
}

export function getDisplayMinute(match: Match, atTime: number = now()): number {
  // Always derived from the clock, never left blank for manual entry — before
  // kick-off there's simply no elapsed time yet, so it reads minute 0.
  if (!match.kickoff_at) return 0;
  const base = match.half === 2 ? 45 : 0;
  return base + Math.floor(getElapsedMs(match, atTime) / 60000) + 1;
}

// Kicks off the match: starts the clock running from 0:00 in the 1st half.
export async function startClock(id: string): Promise<void> {
  const db = await getDb();
  const t = now();
  await db.runAsync(
    `UPDATE matches SET status = 'in_progress', kickoff_at = COALESCE(kickoff_at, ?), half = 1, clock_running = 1, clock_started_at = ?, clock_offset_ms = 0, updated_at = ?, synced = 0 WHERE id = ?`,
    [t, t, t, id]
  );
}

export async function pauseClock(id: string): Promise<void> {
  const db = await getDb();
  const match = await getMatch(id);
  if (!match || !match.clock_running) return;
  const t = now();
  const elapsed = getElapsedMs(match, t);
  await db.runAsync(
    `UPDATE matches SET clock_running = 0, clock_started_at = NULL, clock_offset_ms = ?, updated_at = ?, synced = 0 WHERE id = ?`,
    [elapsed, t, id]
  );
}

export async function resumeClock(id: string): Promise<void> {
  const db = await getDb();
  const t = now();
  await db.runAsync(
    `UPDATE matches SET clock_running = 1, clock_started_at = ?, updated_at = ?, synced = 0 WHERE id = ?`,
    [t, t, id]
  );
}

// Zeroes out the current half's stopwatch (e.g. to correct a mis-tap) and
// pauses it, without touching which half it is or anything already recorded.
export async function resetClock(id: string): Promise<void> {
  const db = await getDb();
  const t = now();
  await db.runAsync(
    `UPDATE matches SET clock_running = 0, clock_started_at = NULL, clock_offset_ms = 0, updated_at = ?, synced = 0 WHERE id = ?`,
    [t, id]
  );
}

// Moves the match into the 2nd half, resetting the stopwatch to 0:00 (the
// recorded minute still carries on from 45 via `half`). Leaves the clock
// paused so the pause/resume flow stays consistent either way it's called.
export async function startSecondHalf(id: string): Promise<void> {
  const db = await getDb();
  const t = now();
  await db.runAsync(
    `UPDATE matches SET second_half_at = ?, half = 2, clock_offset_ms = 0, clock_running = 0, clock_started_at = NULL, updated_at = ?, synced = 0 WHERE id = ?`,
    [t, t, id]
  );
}

export async function finishMatch(id: string): Promise<void> {
  const match = await getMatch(id);
  if (!match) return;
  let result: MatchResult = 'draw';
  if (match.team1_score > match.team2_score) result = 'team1';
  else if (match.team2_score > match.team1_score) result = 'team2';
  const db = await getDb();
  await db.runAsync(
    `UPDATE matches SET status = 'finished', result = ?, updated_at = ?, synced = 0 WHERE id = ?`,
    [result, now(), id]
  );
}

export async function recomputeScore(matchId: string): Promise<void> {
  const db = await getDb();
  const t1 = await db.getFirstAsync<{ c: number }>(
    `SELECT COUNT(*) as c FROM events WHERE match_id = ? AND event_type = 'goal' AND team = 1 AND deleted = 0`,
    [matchId]
  );
  const t2 = await db.getFirstAsync<{ c: number }>(
    `SELECT COUNT(*) as c FROM events WHERE match_id = ? AND event_type = 'goal' AND team = 2 AND deleted = 0`,
    [matchId]
  );
  await db.runAsync(
    `UPDATE matches SET team1_score = ?, team2_score = ?, updated_at = ?, synced = 0 WHERE id = ?`,
    [t1?.c ?? 0, t2?.c ?? 0, now(), matchId]
  );
}

// ---------- Events ----------

export interface AddEventOptions {
  // Only meaningful for event_type 'card'; defaults to 'yellow' if omitted.
  cardType?: CardType;
  // Lets the quick pitch-tap flow (SOT/Shot/Card) stamp a location right at
  // creation time, instead of waiting for the Annotate sheet.
  x?: number | null;
  y?: number | null;
}

export async function addEvent(
  matchId: string,
  team: 1 | 2,
  eventType: EventType,
  options?: AddEventOptions
): Promise<MatchEvent> {
  const db = await getDb();
  const match = await getMatch(matchId);
  if (!match) throw new Error('Match not found');
  const half: 1 | 2 = match.half;
  const minute = getDisplayMinute(match);
  const t = now();
  const id = newId();
  const x = options?.x ?? null;
  const y = options?.y ?? null;
  await db.runAsync(
    `INSERT INTO events (id, match_id, team, event_type, minute, half, player_name, player_jersey, assist_name, assist_jersey, goal_type, card_type, x, y, assist_x, assist_y, annotated, deleted, created_at, updated_at, synced)
     VALUES (?, ?, ?, ?, ?, ?, NULL, NULL, NULL, NULL, ?, ?, ?, ?, NULL, NULL, 0, 0, ?, ?, 0)`,
    [
      id,
      matchId,
      team,
      eventType,
      minute,
      half,
      eventType === 'goal' ? 'open_play' : null,
      eventType === 'card' ? options?.cardType ?? 'yellow' : null,
      x,
      y,
      t,
      t,
    ]
  );
  if (eventType === 'goal') {
    await recomputeScore(matchId);
  }
  const row = await db.getFirstAsync<MatchEvent>(`SELECT * FROM events WHERE id = ?`, [id]);
  return row!;
}

export interface EventUpdateFields {
  team?: 1 | 2;
  minute?: number | null;
  player_name?: string | null;
  player_jersey?: number | null;
  assist_name?: string | null;
  assist_jersey?: number | null;
  goal_type?: GoalType | null;
  card_type?: CardType | null;
  x?: number | null;
  y?: number | null;
  assist_x?: number | null;
  assist_y?: number | null;
}

export async function updateEvent(eventId: string, fields: EventUpdateFields): Promise<void> {
  const db = await getDb();
  const existing = await db.getFirstAsync<MatchEvent>(`SELECT * FROM events WHERE id = ?`, [
    eventId,
  ]);
  if (!existing) return;
  const merged = { ...existing, ...fields };
  await db.runAsync(
    `UPDATE events SET team = ?, minute = ?, player_name = ?, player_jersey = ?, assist_name = ?, assist_jersey = ?, goal_type = ?, card_type = ?, x = ?, y = ?, assist_x = ?, assist_y = ?, annotated = 1, updated_at = ?, synced = 0 WHERE id = ?`,
    [
      merged.team,
      merged.minute,
      merged.player_name,
      merged.player_jersey,
      merged.assist_name,
      merged.assist_jersey,
      merged.goal_type,
      merged.card_type,
      merged.x,
      merged.y,
      merged.assist_x,
      merged.assist_y,
      now(),
      eventId,
    ]
  );
  if (existing.event_type === 'goal') {
    await recomputeScore(existing.match_id);
  }
}

export async function updateEventMinute(eventId: string, minute: number | null): Promise<void> {
  const db = await getDb();
  await db.runAsync(`UPDATE events SET minute = ?, updated_at = ?, synced = 0 WHERE id = ?`, [
    minute,
    now(),
    eventId,
  ]);
}

export async function softDeleteEvent(eventId: string): Promise<void> {
  const db = await getDb();
  const existing = await db.getFirstAsync<MatchEvent>(`SELECT * FROM events WHERE id = ?`, [
    eventId,
  ]);
  if (!existing) return;
  await db.runAsync(`UPDATE events SET deleted = 1, updated_at = ?, synced = 0 WHERE id = ?`, [
    now(),
    eventId,
  ]);
  if (existing.event_type === 'goal') {
    await recomputeScore(existing.match_id);
  }
}

export async function undoLastEvent(matchId: string): Promise<MatchEvent | null> {
  const db = await getDb();
  const last = await db.getFirstAsync<MatchEvent>(
    `SELECT * FROM events WHERE match_id = ? AND deleted = 0 ORDER BY created_at DESC LIMIT 1`,
    [matchId]
  );
  if (!last) return null;
  await softDeleteEvent(last.id);
  return last;
}

export async function getEvents(matchId: string): Promise<MatchEvent[]> {
  const db = await getDb();
  return db.getAllAsync<MatchEvent>(
    `SELECT * FROM events WHERE match_id = ? AND deleted = 0 ORDER BY created_at DESC`,
    [matchId]
  );
}

export async function getEvent(eventId: string): Promise<MatchEvent | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<MatchEvent>(`SELECT * FROM events WHERE id = ?`, [eventId]);
  return row ?? null;
}

// ---------- Players ----------

export async function getTeamNames(): Promise<string[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ team_name: string }>(
    `SELECT team1 as team_name FROM matches
     UNION
     SELECT team2 as team_name FROM matches
     UNION
     SELECT team_name FROM players
     ORDER BY team_name ASC`
  );
  return rows.map((r) => r.team_name);
}

export async function getPlayers(teamName: string): Promise<Player[]> {
  const db = await getDb();
  return db.getAllAsync<Player>(
    `SELECT * FROM players WHERE team_name = ? ORDER BY jersey ASC`,
    [teamName]
  );
}

export async function addPlayer(
  teamName: string,
  name: string,
  jersey: number
): Promise<{ ok: true; player: Player } | { ok: false; error: string }> {
  const db = await getDb();
  const dup = await db.getFirstAsync<Player>(
    `SELECT * FROM players WHERE team_name = ? AND jersey = ?`,
    [teamName, jersey]
  );
  if (dup) {
    return { ok: false, error: `Jersey #${jersey} is already used by ${dup.name}` };
  }
  const t = now();
  const id = newId();
  await db.runAsync(
    `INSERT INTO players (id, team_name, name, jersey, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)`,
    [id, teamName, name, jersey, t, t]
  );
  const row = await db.getFirstAsync<Player>(`SELECT * FROM players WHERE id = ?`, [id]);
  return { ok: true, player: row! };
}

export async function updatePlayer(
  id: string,
  name: string,
  jersey: number
): Promise<{ ok: true } | { ok: false; error: string }> {
  const db = await getDb();
  const existing = await db.getFirstAsync<Player>(`SELECT * FROM players WHERE id = ?`, [id]);
  if (!existing) return { ok: false, error: 'Player not found' };
  const dup = await db.getFirstAsync<Player>(
    `SELECT * FROM players WHERE team_name = ? AND jersey = ? AND id != ?`,
    [existing.team_name, jersey, id]
  );
  if (dup) {
    return { ok: false, error: `Jersey #${jersey} is already used by ${dup.name}` };
  }
  await db.runAsync(`UPDATE players SET name = ?, jersey = ?, updated_at = ? WHERE id = ?`, [
    name,
    jersey,
    now(),
    id,
  ]);
  return { ok: true };
}

export async function deletePlayer(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync(`DELETE FROM players WHERE id = ?`, [id]);
}

// ---------- Sync support ----------

export async function getUnsyncedMatches(): Promise<Match[]> {
  const db = await getDb();
  return db.getAllAsync<Match>(`SELECT * FROM matches WHERE synced = 0`);
}

export async function getUnsyncedEvents(): Promise<MatchEvent[]> {
  const db = await getDb();
  return db.getAllAsync<MatchEvent>(`SELECT * FROM events WHERE synced = 0`);
}

export async function getPendingSyncCount(): Promise<number> {
  const db = await getDb();
  const m = await db.getFirstAsync<{ c: number }>(
    `SELECT COUNT(*) as c FROM matches WHERE synced = 0`
  );
  const e = await db.getFirstAsync<{ c: number }>(
    `SELECT COUNT(*) as c FROM events WHERE synced = 0`
  );
  return (m?.c ?? 0) + (e?.c ?? 0);
}

export async function markMatchSynced(id: string, ifUpdatedAt: number): Promise<void> {
  const db = await getDb();
  await db.runAsync(`UPDATE matches SET synced = 1 WHERE id = ? AND updated_at = ?`, [
    id,
    ifUpdatedAt,
  ]);
}

export async function markEventSynced(id: string, ifUpdatedAt: number): Promise<void> {
  const db = await getDb();
  await db.runAsync(`UPDATE events SET synced = 1 WHERE id = ? AND updated_at = ?`, [
    id,
    ifUpdatedAt,
  ]);
}
