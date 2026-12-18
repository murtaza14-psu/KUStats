export type MatchStatus = 'not_started' | 'in_progress' | 'finished';
export type MatchResult = 'team1' | 'team2' | 'draw' | null;
export type EventType = 'goal' | 'card' | 'sot' | 'shot';
export type GoalType = 'open_play' | 'penalty' | 'set_piece' | 'own_goal';
export type CardType = 'yellow' | 'red';

export interface Match {
  id: string;
  match_no: number;
  team1: string;
  team2: string;
  scheduled: string | null;
  status: MatchStatus;
  kickoff_at: number | null;
  second_half_at: number | null;
  half: 1 | 2;
  clock_running: number;
  clock_started_at: number | null;
  clock_offset_ms: number;
  team1_score: number;
  team2_score: number;
  result: MatchResult;
  is_custom: number;
  created_at: number;
  updated_at: number;
  synced: number;
}

export interface Player {
  id: string;
  team_name: string;
  name: string;
  jersey: number;
  created_at: number;
  updated_at: number;
}

export interface MatchEvent {
  id: string;
  match_id: string;
  team: 1 | 2;
  event_type: EventType;
  minute: number | null;
  half: 1 | 2;
  player_name: string | null;
  player_jersey: number | null;
  assist_name: string | null;
  assist_jersey: number | null;
  goal_type: GoalType | null;
  card_type: CardType | null;
  x: number | null;
  y: number | null;
  assist_x: number | null;
  assist_y: number | null;
  annotated: number;
  deleted: number;
  created_at: number;
  updated_at: number;
  synced: number;
}
