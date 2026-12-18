import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { Match, MatchEvent } from './types';

function eventTypeLabel(type: MatchEvent['event_type']): string {
  if (type === 'goal') return 'Goal';
  if (type === 'card') return 'Card';
  if (type === 'sot') return 'Shot on Target';
  return 'Shot';
}

// Resolves the date this match was actually played: the moment Kick-off was
// tapped, falling back to the planned fixture date, then to when the row
// was created (covers the rare case neither of those is set).
export function getMatchDate(match: Match): Date {
  if (match.kickoff_at) return new Date(match.kickoff_at);
  if (match.scheduled) {
    const parsed = new Date(match.scheduled);
    if (!isNaN(parsed.getTime())) return parsed;
  }
  return new Date(match.created_at);
}

function isoDateSlug(d: Date): string {
  return d.toISOString().slice(0, 10); // YYYY-MM-DD
}

export function formatMatchDateLabel(match: Match): string {
  return getMatchDate(match).toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function sanitizeForFilename(name: string): string {
  return name.trim().replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'team';
}

function csvField(value: string | number | null): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

const CSV_HEADERS = [
  'Date',
  'Team',
  'Event',
  'Minute',
  'Half',
  'Player',
  'Player Jersey',
  'Assist Name',
  'Assist Jersey',
  'Goal Type',
  'Card Type',
  'X',
  'Y',
  'Assist X',
  'Assist Y',
];

export function buildMatchCsv(match: Match, events: MatchEvent[]): string {
  const dateSlug = isoDateSlug(getMatchDate(match));
  const sorted = [...events].sort((a, b) => {
    if (a.half !== b.half) return a.half - b.half;
    if ((a.minute ?? 0) !== (b.minute ?? 0)) return (a.minute ?? 0) - (b.minute ?? 0);
    return a.created_at - b.created_at;
  });

  const rows = sorted.map((e) => {
    const teamName = e.team === 1 ? match.team1 : match.team2;
    return [
      dateSlug,
      teamName,
      eventTypeLabel(e.event_type),
      e.minute,
      e.half,
      e.player_name,
      e.player_jersey,
      e.assist_name,
      e.assist_jersey,
      e.goal_type,
      e.card_type,
      e.x !== null ? Math.round(e.x * 1000) / 1000 : null,
      e.y !== null ? Math.round(e.y * 1000) / 1000 : null,
      e.assist_x !== null ? Math.round(e.assist_x * 1000) / 1000 : null,
      e.assist_y !== null ? Math.round(e.assist_y * 1000) / 1000 : null,
    ]
      .map(csvField)
      .join(',');
  });

  return [CSV_HEADERS.join(','), ...rows].join('\n');
}

export function buildMatchCsvFilename(match: Match): string {
  const dateSlug = isoDateSlug(getMatchDate(match));
  return `${sanitizeForFilename(match.team1)}_vs_${sanitizeForFilename(match.team2)}_${dateSlug}_stats.csv`;
}

export async function exportMatchCsv(match: Match, events: MatchEvent[]): Promise<void> {
  const csv = buildMatchCsv(match, events);
  const filename = buildMatchCsvFilename(match);
  const file = new File(Paths.cache, filename);
  if (file.exists) file.delete();
  file.create();
  await file.write(csv);

  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(file.uri, {
      mimeType: 'text/csv',
      dialogTitle: `Export ${match.team1} vs ${match.team2}`,
      UTI: 'public.comma-separated-values-text',
    });
  } else {
    throw new Error('Sharing is not available on this device.');
  }
}
