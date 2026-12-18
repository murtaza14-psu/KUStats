// Generated from "KUSC 22nd - 2026_27 - Senior Boys KHI.pdf" (project root).
// Seeded into the DB on first launch, then re-applied only to matches that
// are still "not_started" whenever FIXTURES_VERSION increases (see db.ts).
// Bump this number any time this file's data changes after the app has
// already been run once.
export const FIXTURES_VERSION = 3;

export interface FixtureRow {
  match_no: number;
  team1: string;
  team2: string;
  scheduled: string;
}

export const FIXTURES: FixtureRow[] = [
  // Test entry only — not a real fixture. match_no 0 sorts before match 1,
  // and its own "TEST MATCH" day-group header keeps it separate from the
  // real schedule, so it's easy to use for trying out recording/export/etc.
  { match_no: 0, team1: 'Test Team A', team2: 'Test Team B', scheduled: 'TEST MATCH' },

  { match_no: 1, team1: 'Army Public School COD', team2: 'Nixor White', scheduled: 'Sat 19 Dec, 10:00 AM' },
  { match_no: 2, team1: 'NCR-CET', team2: 'Head Start School System', scheduled: 'Sat 19 Dec, 11:45 AM' },
  { match_no: 3, team1: 'Karachi Grammar School', team2: 'Wahaj Hussain Schooling System', scheduled: 'Sat 19 Dec, 1:30 PM' },
  { match_no: 4, team1: 'Highbrow College', team2: 'Hueser College', scheduled: 'Sat 19 Dec, 3:15 PM' },

  { match_no: 5, team1: "Aga Khan HSS Karimabad", team2: "Generation's School", scheduled: 'Sun 20 Dec, 10:00 AM' },
  { match_no: 6, team1: 'Credo College', team2: 'BCP PECHS', scheduled: 'Sun 20 Dec, 11:45 AM' },
  { match_no: 7, team1: 'The Concept School', team2: 'Foundation Public School', scheduled: 'Sun 20 Dec, 1:30 PM' },
  { match_no: 8, team1: 'Alpha College', team2: 'Commecs College', scheduled: 'Sun 20 Dec, 3:15 PM' },

  { match_no: 9, team1: 'Hueser College', team2: 'Prince Aly HSS', scheduled: 'Mon 21 Dec, 10:00 AM' },
  { match_no: 10, team1: 'Sceptre College', team2: 'Wahaj Hussain Schooling System', scheduled: 'Mon 21 Dec, 11:45 AM' },
  { match_no: 11, team1: 'Bahria College NORE', team2: 'Titan College', scheduled: 'Mon 21 Dec, 1:30 PM' },
  { match_no: 12, team1: 'Karachi Grammar School', team2: 'BSS Jauhar', scheduled: 'Mon 21 Dec, 3:15 PM' },

  { match_no: 13, team1: 'Cedar College DHA', team2: 'NCR-CET', scheduled: 'Tue 22 Dec, 10:00 AM' },
  { match_no: 14, team1: 'Habib Public School', team2: 'Head Start School System', scheduled: 'Tue 22 Dec, 11:45 AM' },
  { match_no: 15, team1: 'BCP PECHS', team2: 'Army Public School COD', scheduled: 'Tue 22 Dec, 1:30 PM' },
  { match_no: 16, team1: 'Aga Khan HSS Karimabad', team2: 'The Concept School', scheduled: 'Tue 22 Dec, 3:15 PM' },

  { match_no: 17, team1: 'Bahria College Karsaz', team2: 'Meritorious College', scheduled: 'Wed 23 Dec, 10:00 AM' },
  { match_no: 18, team1: 'Cedar College PECHS', team2: 'Happy Palace Grammar School', scheduled: 'Wed 23 Dec, 11:45 AM' },
  { match_no: 19, team1: 'The Lyceum', team2: 'Beaconhouse Gulshan', scheduled: 'Wed 23 Dec, 1:30 PM' },
  { match_no: 20, team1: 'Highbrow College', team2: 'Prince Aly HSS', scheduled: 'Wed 23 Dec, 3:15 PM' },

  { match_no: 21, team1: 'Bahria College NORE', team2: 'Army Public School Malir', scheduled: 'Thu 24 Dec, 10:00 AM' },
  { match_no: 22, team1: "Generation's School", team2: 'Foundation Public School', scheduled: 'Thu 24 Dec, 11:45 AM' },
  { match_no: 23, team1: 'Habib Public School', team2: 'NCR-CET', scheduled: 'Thu 24 Dec, 1:30 PM' },
  { match_no: 24, team1: 'Credo College', team2: 'Army Public School COD', scheduled: 'Thu 24 Dec, 3:15 PM' },

  { match_no: 25, team1: 'Whales College', team2: 'Titan College', scheduled: 'Fri 25 Dec, 10:00 AM' },
  { match_no: 26, team1: 'Cedar College DHA', team2: 'Head Start School System', scheduled: 'Fri 25 Dec, 11:45 AM' },
  { match_no: 27, team1: 'The Lyceum', team2: 'Happy Palace Grammar School', scheduled: 'Fri 25 Dec, 2:45 PM' },
  { match_no: 28, team1: 'Meritorious College', team2: 'Commecs College', scheduled: 'Fri 25 Dec, 4:15 PM' },

  { match_no: 29, team1: 'Nixor Red', team2: 'Prince Aly HSS', scheduled: 'Sat 26 Dec, 10:00 AM' },
  { match_no: 30, team1: 'BCP PECHS', team2: 'Nixor White', scheduled: 'Sat 26 Dec, 11:45 AM' },
  { match_no: 31, team1: "Generation's School", team2: 'The Concept School', scheduled: 'Sat 26 Dec, 1:30 PM' },
  { match_no: 32, team1: 'Cedar College PECHS', team2: 'Beaconhouse Gulshan', scheduled: 'Sat 26 Dec, 3:15 PM' },

  { match_no: 33, team1: 'Alpha College', team2: 'Bahria College Karsaz', scheduled: 'Sun 27 Dec, 10:00 AM' },
  { match_no: 34, team1: 'Whales College', team2: 'Bahria College NORE', scheduled: 'Sun 27 Dec, 11:45 AM' },
  { match_no: 35, team1: 'Army Public School Malir', team2: 'Titan College', scheduled: 'Sun 27 Dec, 1:30 PM' },
  { match_no: 36, team1: 'Karachi Grammar School', team2: 'Sceptre College', scheduled: 'Sun 27 Dec, 3:15 PM' },

  { match_no: 37, team1: 'Happy Palace Grammar School', team2: 'Beaconhouse Gulshan', scheduled: 'Mon 28 Dec, 10:00 AM' },
  { match_no: 38, team1: 'The Lyceum', team2: 'Cedar College PECHS', scheduled: 'Mon 28 Dec, 11:45 AM' },
  { match_no: 39, team1: 'Wahaj Hussain Schooling System', team2: 'BSS Jauhar', scheduled: 'Mon 28 Dec, 1:30 PM' },
  { match_no: 40, team1: 'Nixor Red', team2: 'Highbrow College', scheduled: 'Mon 28 Dec, 3:15 PM' },

  { match_no: 41, team1: 'Whales College', team2: 'Army Public School Malir', scheduled: 'Tue 29 Dec, 10:00 AM' },
  { match_no: 42, team1: 'Aga Khan HSS Karimabad', team2: 'Foundation Public School', scheduled: 'Tue 29 Dec, 11:45 AM' },
  { match_no: 43, team1: 'Cedar College DHA', team2: 'Habib Public School', scheduled: 'Tue 29 Dec, 1:30 PM' },
  { match_no: 44, team1: 'Alpha College', team2: 'Meritorious College', scheduled: 'Tue 29 Dec, 3:15 PM' },

  { match_no: 45, team1: 'Sceptre College', team2: 'BSS Jauhar', scheduled: 'Wed 30 Dec, 10:00 AM' },
  { match_no: 46, team1: 'Nixor Red', team2: 'Hueser College', scheduled: 'Wed 30 Dec, 11:45 AM' },
  { match_no: 47, team1: 'Bahria College Karsaz', team2: 'Commecs College', scheduled: 'Wed 30 Dec, 1:30 PM' },
  { match_no: 48, team1: 'Credo College', team2: 'Nixor White', scheduled: 'Wed 30 Dec, 3:15 PM' },
];
