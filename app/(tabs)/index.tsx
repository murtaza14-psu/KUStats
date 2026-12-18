import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  SectionList,
  Pressable,
  StyleSheet,
  Alert,
  RefreshControl,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  addCustomFixture,
  getMatches,
  getTeamNames,
  resetMatch,
  startMatch,
} from '../../src/db';
import { getLastSyncedAt, isSyncRunning, onSyncStateChange, runSync } from '../../src/sync';
import { getPendingSyncCount } from '../../src/db';
import type { Match, MatchStatus } from '../../src/types';
import { colors } from '../../src/theme';
import AddFixtureModal from '../../src/components/AddFixtureModal';

type Filter = 'all' | MatchStatus;

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'not_started', label: 'Not started' },
  { key: 'in_progress', label: 'In progress' },
  { key: 'finished', label: 'Finished' },
];

function statusLabel(status: MatchStatus): string {
  if (status === 'not_started') return 'Not started';
  if (status === 'in_progress') return 'In progress';
  return 'Finished';
}

function statusColor(status: MatchStatus): string {
  if (status === 'not_started') return colors.badgeNotStarted;
  if (status === 'in_progress') return colors.badgeInProgress;
  return colors.badgeFinished;
}

// "Sat 19 Dec, 10:00 AM" -> "Sat 19 Dec"
function dayLabel(scheduled: string | null): string {
  if (!scheduled) return 'Unscheduled';
  const commaIndex = scheduled.indexOf(',');
  return commaIndex === -1 ? scheduled : scheduled.slice(0, commaIndex);
}

function groupByDay(items: Match[]): { title: string; data: Match[] }[] {
  const sections: { title: string; data: Match[] }[] = [];
  for (const item of items) {
    const title = dayLabel(item.scheduled);
    const lastSection = sections[sections.length - 1];
    if (lastSection && lastSection.title === title) {
      lastSection.data.push(item);
    } else {
      sections.push({ title, data: [item] });
    }
  }
  return sections;
}

export default function FixturesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [matches, setMatches] = useState<Match[]>([]);
  const [filter, setFilter] = useState<Filter>('all');
  const [pending, setPending] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [teamNames, setTeamNames] = useState<string[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const [m, names, p] = await Promise.all([getMatches(), getTeamNames(), getPendingSyncCount()]);
    setMatches(m);
    setTeamNames(names);
    setPending(p);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  useEffect(() => {
    const unsub = onSyncStateChange(() => {
      setSyncing(isSyncRunning());
      load();
    });
    return unsub;
  }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const handleSyncNow = () => {
    runSync();
  };

  const handleTap = (match: Match) => {
    if (match.status === 'not_started') {
      Alert.alert('Start match?', `Start ${match.team1} vs ${match.team2}?`, [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Yes',
          onPress: async () => {
            await startMatch(match.id);
            router.push(`/match/${match.id}`);
          },
        },
      ]);
    } else if (match.status === 'in_progress') {
      router.push(`/match/${match.id}`);
    } else {
      router.push(`/summary/${match.id}`);
    }
  };

  const handleLongPress = (match: Match) => {
    if (match.status === 'not_started') {
      Alert.alert('Not started', 'This match hasn\u2019t been started yet.');
      return;
    }
    Alert.alert(
      'Reset match?',
      `This clears the score and every recorded event for ${match.team1} vs ${match.team2}, and sets it back to "Not started". This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: async () => {
            await resetMatch(match.id);
            load();
          },
        },
      ]
    );
  };

  const handleAddFixture = async (team1: string, team2: string, scheduled: string | null) => {
    await addCustomFixture(team1, team2, scheduled);
    setShowAdd(false);
    load();
  };

  const filtered = matches.filter((m) => filter === 'all' || m.status === filter);
  const sections = groupByDay(filtered);

  return (
    <View style={[styles.container, { paddingTop: insets.top + 16 }]}>
      <View style={styles.header}>
        <Text style={styles.title}>Fixtures</Text>
        <View style={styles.syncRow}>
          <Text style={styles.syncText}>
            {syncing ? 'Syncing…' : pending === 0 ? 'All synced' : `${pending} pending`}
          </Text>
          <Pressable style={styles.syncBtn} onPress={handleSyncNow}>
            <Text style={styles.syncBtnText}>Sync now</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.filterRow}>
        {FILTERS.map((f) => (
          <Pressable
            key={f.key}
            onPress={() => setFilter(f.key)}
            style={[styles.filterChip, filter === f.key && styles.filterChipActive]}
          >
            <Text style={[styles.filterText, filter === f.key && styles.filterTextActive]}>
              {f.label}
            </Text>
          </Pressable>
        ))}
      </View>
      <Text style={styles.hint}>Long-press a match to reset it to "Not started".</Text>

      <SectionList
        sections={sections}
        keyExtractor={(item) => item.id}
        style={styles.list}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: insets.bottom + 90 },
        ]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        ListEmptyComponent={<Text style={styles.empty}>No fixtures in this filter.</Text>}
        stickySectionHeadersEnabled={false}
        renderSectionHeader={({ section }) => (
          <View style={styles.dayHeader}>
            <Text style={styles.dayHeaderText}>{section.title}</Text>
            <View style={styles.dayDivider} />
          </View>
        )}
        renderItem={({ item }) => (
          <Pressable
            style={styles.card}
            onPress={() => handleTap(item)}
            onLongPress={() => handleLongPress(item)}
          >
            <View style={styles.cardTop}>
              <Text style={styles.matchNo}>#{item.match_no}</Text>
              <View style={[styles.badge, { backgroundColor: statusColor(item.status) }]}>
                <Text style={styles.badgeText}>{statusLabel(item.status)}</Text>
              </View>
            </View>
            <View style={styles.teamsRow}>
              <Text style={styles.teamName} numberOfLines={1}>
                {item.team1}
              </Text>
              {item.status !== 'not_started' ? (
                <Text style={styles.score}>
                  {item.team1_score} - {item.team2_score}
                </Text>
              ) : (
                <Text style={styles.vs}>vs</Text>
              )}
              <Text style={[styles.teamName, styles.teamNameRight]} numberOfLines={1}>
                {item.team2}
              </Text>
            </View>
            {item.scheduled && <Text style={styles.scheduled}>{item.scheduled}</Text>}
          </Pressable>
        )}
      />

      <Pressable style={styles.fab} onPress={() => setShowAdd(true)}>
        <Text style={styles.fabText}>+ Add fixture</Text>
      </Pressable>

      <AddFixtureModal
        visible={showAdd}
        teamSuggestions={teamNames}
        onClose={() => setShowAdd(false)}
        onSave={handleAddFixture}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  header: {
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  title: { color: colors.text, fontSize: 28, fontWeight: '800', marginBottom: 8 },
  syncRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  syncText: { color: colors.textMuted, fontSize: 13 },
  syncBtn: {
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  syncBtnText: { color: colors.accent, fontSize: 13, fontWeight: '600' },
  filterRow: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    gap: 8,
    marginBottom: 12,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
    backgroundColor: colors.surfaceAlt,
  },
  filterChipActive: { backgroundColor: colors.accent },
  filterText: { color: colors.textMuted, fontSize: 12, fontWeight: '600' },
  filterTextActive: { color: '#06240F' },
  hint: {
    color: colors.textMuted,
    fontSize: 11,
    paddingHorizontal: 20,
    marginBottom: 8,
    fontStyle: 'italic',
  },
  list: { flex: 1 },
  listContent: { paddingHorizontal: 20 },
  empty: { color: colors.textMuted, textAlign: 'center', marginTop: 40 },
  dayHeader: { marginTop: 14, marginBottom: 8 },
  dayHeaderText: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  dayDivider: { height: 1, backgroundColor: colors.border },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  matchNo: { color: colors.textMuted, fontSize: 12, fontWeight: '600' },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  badgeText: { color: '#06240F', fontSize: 11, fontWeight: '700' },
  teamsRow: { flexDirection: 'row', alignItems: 'center' },
  teamName: { color: colors.text, fontSize: 15, fontWeight: '600', flex: 1 },
  teamNameRight: { textAlign: 'right' },
  vs: { color: colors.textMuted, fontSize: 13, marginHorizontal: 8 },
  score: { color: colors.accent, fontSize: 18, fontWeight: '800', marginHorizontal: 8 },
  scheduled: { color: colors.textMuted, fontSize: 12, marginTop: 6 },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 110,
    backgroundColor: colors.accent,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 24,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  fabText: { color: '#06240F', fontWeight: '700', fontSize: 14 },
});
