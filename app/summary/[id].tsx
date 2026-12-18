import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getEvents, getMatch, reopenMatch } from '../../src/db';
import { exportMatchCsv, formatMatchDateLabel } from '../../src/export';
import type { Match, MatchEvent } from '../../src/types';
import { colors } from '../../src/theme';

interface StatRow {
  label: string;
  team1: number;
  team2: number;
}

function computeStats(match: Match, events: MatchEvent[]): StatRow[] {
  const count = (team: 1 | 2, pred: (e: MatchEvent) => boolean) =>
    events.filter((e) => e.team === team && pred(e)).length;

  return [
    { label: 'Goals', team1: match.team1_score, team2: match.team2_score },
    {
      label: 'Shots on Target',
      team1: count(1, (e) => e.event_type === 'sot'),
      team2: count(2, (e) => e.event_type === 'sot'),
    },
    {
      label: 'Shots Off Target',
      team1: count(1, (e) => e.event_type === 'shot'),
      team2: count(2, (e) => e.event_type === 'shot'),
    },
    {
      label: 'Yellow Cards',
      team1: count(1, (e) => e.event_type === 'card' && e.card_type === 'yellow'),
      team2: count(2, (e) => e.event_type === 'card' && e.card_type === 'yellow'),
    },
    {
      label: 'Red Cards',
      team1: count(1, (e) => e.event_type === 'card' && e.card_type === 'red'),
      team2: count(2, (e) => e.event_type === 'card' && e.card_type === 'red'),
    },
  ];
}

export default function MatchSummaryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [match, setMatch] = useState<Match | null>(null);
  const [events, setEvents] = useState<MatchEvent[]>([]);
  const [exporting, setExporting] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    const [m, evs] = await Promise.all([getMatch(id), getEvents(id)]);
    setMatch(m);
    setEvents(evs);
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleExport = async () => {
    if (!match) return;
    setExporting(true);
    try {
      await exportMatchCsv(match, events);
    } catch (err) {
      Alert.alert(
        'Export failed',
        err instanceof Error ? err.message : 'Something went wrong while exporting.'
      );
    } finally {
      setExporting(false);
    }
  };

  const handleReopen = () => {
    if (!match) return;
    Alert.alert('Reopen this match?', '', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Yes',
        onPress: async () => {
          await reopenMatch(match.id);
          router.replace(`/match/${match.id}`);
        },
      },
    ]);
  };

  if (!match) {
    return (
      <View style={styles.loading}>
        <Text style={styles.loadingText}>Loading…</Text>
      </View>
    );
  }

  const stats = computeStats(match, events);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: insets.bottom + 32 }}
    >
      <Pressable style={styles.backBtn} onPress={() => router.back()} hitSlop={10}>
        <Text style={styles.backBtnText}>‹ Back</Text>
      </Pressable>

      <Text style={styles.matchNo}>Match #{match.match_no}</Text>
      <Text style={styles.dateLabel}>{formatMatchDateLabel(match)}</Text>

      <View style={styles.scoreRow}>
        <Text style={styles.teamName} numberOfLines={2}>
          {match.team1}
        </Text>
        <Text style={styles.score}>
          {match.team1_score} - {match.team2_score}
        </Text>
        <Text style={[styles.teamName, styles.teamNameRight]} numberOfLines={2}>
          {match.team2}
        </Text>
      </View>

      <View style={styles.statsCard}>
        <View style={styles.statsHeaderRow}>
          <Text style={[styles.statsHeaderTeam, styles.statsHeaderLeft]} numberOfLines={1}>
            {match.team1}
          </Text>
          <Text style={styles.statsHeaderLabel}>Stat</Text>
          <Text style={[styles.statsHeaderTeam, styles.statsHeaderRight]} numberOfLines={1}>
            {match.team2}
          </Text>
        </View>
        {stats.map((row) => (
          <View key={row.label} style={styles.statRow}>
            <Text style={styles.statValue}>{row.team1}</Text>
            <Text style={styles.statLabel}>{row.label}</Text>
            <Text style={styles.statValue}>{row.team2}</Text>
          </View>
        ))}
      </View>

      <Pressable style={styles.exportBtn} onPress={handleExport} disabled={exporting}>
        {exporting ? (
          <ActivityIndicator color="#06240F" />
        ) : (
          <Text style={styles.exportBtnText}>⬇ Export CSV</Text>
        )}
      </Pressable>

      <Pressable style={styles.reopenBtn} onPress={handleReopen}>
        <Text style={styles.reopenBtnText}>Reopen match</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  loadingText: { color: colors.text },
  container: { flex: 1, backgroundColor: colors.bg },
  backBtn: { paddingHorizontal: 20, marginBottom: 12 },
  backBtnText: { color: colors.accent, fontSize: 15, fontWeight: '700' },
  matchNo: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
  dateLabel: {
    color: colors.textMuted,
    fontSize: 13,
    textAlign: 'center',
    marginTop: 2,
    marginBottom: 16,
  },
  scoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  teamName: { color: colors.text, fontSize: 17, fontWeight: '800', flex: 1, textAlign: 'left' },
  teamNameRight: { textAlign: 'right' },
  score: {
    color: colors.accent,
    fontSize: 30,
    fontWeight: '900',
    marginHorizontal: 12,
  },
  statsCard: {
    marginHorizontal: 20,
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 24,
  },
  statsHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  statsHeaderTeam: { flex: 1, color: colors.text, fontSize: 12, fontWeight: '800' },
  statsHeaderLeft: { textAlign: 'center' },
  statsHeaderRight: { textAlign: 'center' },
  statsHeaderLabel: {
    width: 130,
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  statRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 7,
  },
  statValue: {
    flex: 1,
    color: colors.text,
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'center',
  },
  statLabel: {
    width: 130,
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  exportBtn: {
    marginHorizontal: 20,
    backgroundColor: colors.accent,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 10,
  },
  exportBtnText: { color: '#06240F', fontWeight: '800', fontSize: 15 },
  reopenBtn: {
    marginHorizontal: 20,
    backgroundColor: colors.surfaceAlt,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  reopenBtnText: { color: colors.textMuted, fontWeight: '700', fontSize: 13 },
});
