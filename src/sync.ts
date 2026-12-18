import NetInfo from '@react-native-community/netinfo';
import { AppState } from 'react-native';
import { SCRIPT_URL, SECRET, SYNC_CONFIGURED } from './config';
import {
  getUnsyncedEvents,
  getUnsyncedMatches,
  markEventSynced,
  markMatchSynced,
} from './db';
import type { Match, MatchEvent } from './types';

type Listener = () => void;

let isSyncing = false;
let lastSyncedAt: number | null = null;
let debounceTimer: ReturnType<typeof setTimeout> | null = null;
let backoffMs = 5000;
const MAX_BACKOFF = 5 * 60 * 1000;
const listeners = new Set<Listener>();

export function onSyncStateChange(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function notify() {
  listeners.forEach((l) => l());
}

export function getLastSyncedAt(): number | null {
  return lastSyncedAt;
}

export function isSyncRunning(): boolean {
  return isSyncing;
}

function isoString(ms: number | null): string | null {
  if (ms === null || ms === undefined) return null;
  return new Date(ms).toISOString();
}

function matchPayload(m: Match) {
  return {
    id: m.id,
    match_no: m.match_no,
    team1: m.team1,
    team2: m.team2,
    scheduled: m.scheduled,
    status: m.status,
    team1_score: m.team1_score,
    team2_score: m.team2_score,
    result: m.result,
    updated_at: isoString(m.updated_at),
  };
}

function eventPayload(e: MatchEvent, matchesById: Map<string, Match>) {
  const match = matchesById.get(e.match_id);
  return {
    id: e.id,
    match_id: e.match_id,
    match_no: match?.match_no ?? null,
    team1: match?.team1 ?? null,
    team2: match?.team2 ?? null,
    team_credited: e.team,
    team_name: match ? (e.team === 1 ? match.team1 : match.team2) : null,
    event_type: e.event_type,
    minute: e.minute,
    half: e.half,
    player_name: e.player_name,
    player_jersey: e.player_jersey,
    assist_name: e.assist_name,
    assist_jersey: e.assist_jersey,
    goal_type: e.goal_type,
    card_type: e.card_type,
    x: e.x,
    y: e.y,
    assist_x: e.assist_x,
    assist_y: e.assist_y,
    deleted: e.deleted,
    created_at: isoString(e.created_at),
    updated_at: isoString(e.updated_at),
  };
}

async function fetchAllMatchesById(): Promise<Map<string, Match>> {
  // Lightweight: pull from unsynced events' matches via db module to avoid
  // a circular import issue, we just re-query matches lazily per batch.
  const { getMatches } = await import('./db');
  const all = await getMatches();
  const map = new Map<string, Match>();
  for (const m of all) map.set(m.id, m);
  return map;
}

export async function runSync(): Promise<void> {
  if (!SYNC_CONFIGURED) return;
  if (isSyncing) return;
  isSyncing = true;
  notify();
  try {
    const matches = await getUnsyncedMatches();
    const events = await getUnsyncedEvents();
    if (matches.length === 0 && events.length === 0) {
      lastSyncedAt = lastSyncedAt ?? Date.now();
      backoffMs = 5000;
      return;
    }

    const matchesById = await fetchAllMatchesById();

    const BATCH = 200;
    let anySuccess = false;
    let anyFailure = false;

    for (let i = 0; i < Math.max(matches.length, 1); i += BATCH) {
      const matchBatch = matches.slice(i, i + BATCH);
      const eventBatch = i === 0 ? events.slice(0, BATCH) : [];
      if (matchBatch.length === 0 && eventBatch.length === 0) continue;

      const body = JSON.stringify({
        secret: SECRET,
        matches: matchBatch.map(matchPayload),
        events: eventBatch.map((e) => eventPayload(e, matchesById)),
      });

      try {
        const res = await fetch(SCRIPT_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain' },
          body,
        });
        const json = await res.json();
        if (json && json.ok) {
          anySuccess = true;
          for (const m of matchBatch) {
            await markMatchSynced(m.id, m.updated_at);
          }
          for (const e of eventBatch) {
            await markEventSynced(e.id, e.updated_at);
          }
        } else {
          anyFailure = true;
        }
      } catch {
        anyFailure = true;
      }
    }

    // Handle remaining event batches beyond the first matches loop (if more
    // events than one batch and fewer matches).
    if (events.length > BATCH) {
      for (let i = BATCH; i < events.length; i += BATCH) {
        const eventBatch = events.slice(i, i + BATCH);
        const body = JSON.stringify({
          secret: SECRET,
          matches: [],
          events: eventBatch.map((e) => eventPayload(e, matchesById)),
        });
        try {
          const res = await fetch(SCRIPT_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain' },
            body,
          });
          const json = await res.json();
          if (json && json.ok) {
            anySuccess = true;
            for (const e of eventBatch) {
              await markEventSynced(e.id, e.updated_at);
            }
          } else {
            anyFailure = true;
          }
        } catch {
          anyFailure = true;
        }
      }
    }

    if (anySuccess && !anyFailure) {
      backoffMs = 5000;
      lastSyncedAt = Date.now();
    } else if (anyFailure) {
      backoffMs = Math.min(backoffMs * 2, MAX_BACKOFF);
    }
  } catch {
    backoffMs = Math.min(backoffMs * 2, MAX_BACKOFF);
  } finally {
    isSyncing = false;
    notify();
  }
}

export function scheduleDebouncedSync(delayMs = 2000): void {
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    runSync();
  }, delayMs);
}

let started = false;

export function startSyncEngine(): void {
  if (started) return;
  started = true;

  NetInfo.addEventListener((state) => {
    if (state.isConnected) {
      runSync();
    }
  });

  AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      runSync();
    }
  });

  setInterval(() => {
    runSync();
  }, 60000);

  runSync();
}
