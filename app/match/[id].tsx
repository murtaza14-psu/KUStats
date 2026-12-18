import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  BackHandler,
  Alert,
  ScrollView,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as ScreenOrientation from 'expo-screen-orientation';
import * as NavigationBar from 'expo-navigation-bar';
import { useKeepAwake } from 'expo-keep-awake';
import {
  addEvent,
  finishMatch,
  getElapsedMs,
  getEvents,
  getMatch,
  pauseClock,
  resetClock,
  resumeClock,
  startClock,
  startSecondHalf,
  undoLastEvent,
  updateEventMinute,
} from '../../src/db';
import type { CardType, Match, MatchEvent } from '../../src/types';
import { colors } from '../../src/theme';
import AnnotateSheet from '../../src/components/AnnotateSheet';
import QuickLocationModal from '../../src/components/QuickLocationModal';
import type { PitchPoint } from '../../src/components/PitchPicker';

function formatHalfLabel(match: Match): string {
  if (!match.kickoff_at) return 'Not kicked off';
  return match.half === 2 ? '2nd half' : '1st half';
}

function formatClock(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const mm = Math.floor(totalSeconds / 60);
  const ss = totalSeconds % 60;
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

function eventIcon(e: MatchEvent): string {
  if (e.event_type === 'goal') return '⚽';
  if (e.event_type === 'card') return e.card_type === 'red' ? '🟥' : '🟨';
  if (e.event_type === 'sot') return '🎯';
  return '👟';
}

function eventLabel(e: Pick<MatchEvent, 'event_type' | 'card_type'>): string {
  if (e.event_type === 'goal') return 'Goal';
  if (e.event_type === 'card') return e.card_type === 'red' ? 'Red Card' : 'Yellow Card';
  if (e.event_type === 'sot') return 'SOT';
  return 'Shot';
}

export default function MatchScreen() {
  useKeepAwake();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();

  const [match, setMatch] = useState<Match | null>(null);
  const [events, setEvents] = useState<MatchEvent[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const [annotateEvent, setAnnotateEvent] = useState<MatchEvent | null>(null);
  const [tick, setTick] = useState(() => Date.now());
  const [quickEvent, setQuickEvent] = useState<{
    team: 1 | 2;
    type: 'sot' | 'shot' | 'card';
    cardType?: CardType;
  } | null>(null);

  const lastTapRef = useRef<Record<string, number>>({});
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Ticks the on-screen stopwatch every second while the clock is running.
  useEffect(() => {
    if (!match?.clock_running) return;
    const interval = setInterval(() => setTick(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [match?.clock_running]);

  const load = useCallback(async () => {
    if (!id) return;
    const [m, evs] = await Promise.all([getMatch(id), getEvents(id)]);
    setMatch(m);
    setEvents(evs);
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 1800);
  };

  // Orientation + immersive setup / teardown
  useEffect(() => {
    let cancelled = false;
    (async () => {
      await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
      if (cancelled) return;
      try {
        await NavigationBar.setVisibilityAsync('hidden');
      } catch {
        // navigation bar APIs can be unavailable on some devices; ignore
      }
    })();
    return () => {
      cancelled = true;
      (async () => {
        try {
          await NavigationBar.setVisibilityAsync('visible');
        } catch {}
        await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP);
      })();
    };
  }, []);

  // Block hardware back button
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, []);

  // Goal stays a single instant tap — no pitch popup, annotated later.
  const handleGoal = async (team: 1 | 2) => {
    if (!match) return;
    const key = `${team}-goal`;
    const nowTs = Date.now();
    if (lastTapRef.current[key] && nowTs - lastTapRef.current[key] < 400) return;
    lastTapRef.current[key] = nowTs;

    const row = await addEvent(match.id, team, 'goal');
    const teamName = team === 1 ? match.team1 : match.team2;
    showToast(`${eventLabel(row)}: ${teamName}`);
    await load();
  };

  // SOT / Shot / Yellow / Red open the pitch popup instantly; the event is
  // only created once a location is tapped (or dropped if cancelled).
  const openQuickLocation = (team: 1 | 2, type: 'sot' | 'shot' | 'card', cardType?: CardType) => {
    if (!match) return;
    const key = `${team}-${type}-${cardType ?? ''}`;
    const nowTs = Date.now();
    if (lastTapRef.current[key] && nowTs - lastTapRef.current[key] < 400) return;
    lastTapRef.current[key] = nowTs;
    setQuickEvent({ team, type, cardType });
  };

  const handleQuickPick = async (point: PitchPoint) => {
    if (!match || !quickEvent) return;
    const { team, type, cardType } = quickEvent;
    setQuickEvent(null);
    const row = await addEvent(match.id, team, type, { cardType, x: point.x, y: point.y });
    const teamName = team === 1 ? match.team1 : match.team2;
    showToast(`${eventLabel(row)}: ${teamName}`);
    await load();
  };

  const handleKickoff = async () => {
    if (!match) return;
    await startClock(match.id);
    await load();
  };

  const handlePause = async () => {
    if (!match) return;
    await pauseClock(match.id);
    await load();
  };

  const handleResume = async () => {
    if (!match) return;
    await resumeClock(match.id);
    await load();
  };

  const handleResetClock = () => {
    if (!match) return;
    Alert.alert('Reset clock to 00:00?', 'This only affects the running stopwatch, not recorded events.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Reset',
        style: 'destructive',
        onPress: async () => {
          await resetClock(match.id);
          await load();
        },
      },
    ]);
  };

  const handleSecondHalf = async () => {
    if (!match) return;
    await startSecondHalf(match.id);
    await load();
  };

  const handleUndo = async () => {
    if (!match) return;
    const undone = await undoLastEvent(match.id);
    if (undone) {
      const teamName = undone.team === 1 ? match.team1 : match.team2;
      showToast(`Undid: ${eventLabel(undone)} ${teamName}`);
    }
    await load();
  };

  const handleMinuteEdit = async (event: MatchEvent, text: string) => {
    const trimmed = text.trim();
    if (trimmed === '' && event.minute === null) return;
    const parsed = trimmed === '' ? null : parseInt(trimmed, 10);
    const minute = parsed !== null && !isNaN(parsed) ? parsed : null;
    if (minute === event.minute) return;
    await updateEventMinute(event.id, minute);
    await load();
  };

  const handleDeleteEvent = (event: MatchEvent) => {
    Alert.alert('Delete this event?', '', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const { softDeleteEvent } = await import('../../src/db');
          await softDeleteEvent(event.id);
          await load();
        },
      },
    ]);
  };

  const handleFinish = () => {
    if (!match) return;
    Alert.alert(
      'Finish match?',
      `Final score: ${match.team1} ${match.team1_score} - ${match.team2_score} ${match.team2}`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Finish',
          onPress: async () => {
            await finishMatch(match.id);
            router.back();
          },
        },
      ]
    );
  };

  const handleExit = () => {
    router.back();
  };

  if (!match) {
    return (
      <View style={styles.loading}>
        <Text style={styles.loadingText}>Loading…</Text>
      </View>
    );
  }

  const elapsedMs = getElapsedMs(match, tick);
  const clockDisplayMs = match.half === 2 ? elapsedMs + 45 * 60000 : elapsedMs;
  const hasKickedOff = !!match.kickoff_at;
  const isClockRunning = !!match.clock_running;

  return (
    <View style={styles.container}>
      <StatusBar hidden />
      <View style={styles.column}>
        <View style={styles.scoreboard}>
          <Text style={styles.scoreText}>
            {match.team1_score} - {match.team2_score}
          </Text>
          <Text style={styles.halfLabel}>{formatHalfLabel(match)}</Text>
        </View>
        <Text style={styles.teamName} numberOfLines={1}>
          {match.team1}
        </Text>
        <View style={styles.btnGrid}>
          <View style={styles.btnRow}>
            <Pressable
              style={[styles.gridBtn, styles.goalBtn, { backgroundColor: colors.team1 }]}
              onPress={() => handleGoal(1)}
            >
              <Text style={styles.gridBtnText}>GOAL</Text>
            </Pressable>
          </View>
          <View style={styles.btnRow}>
            <Pressable
              style={[styles.gridBtn, styles.yellowBtn]}
              onPress={() => openQuickLocation(1, 'card', 'yellow')}
            >
              <Text style={styles.gridBtnTextSmall}>YELLOW</Text>
            </Pressable>
            <Pressable
              style={[styles.gridBtn, styles.redBtn]}
              onPress={() => openQuickLocation(1, 'card', 'red')}
            >
              <Text style={[styles.gridBtnTextSmall, styles.redBtnText]}>RED</Text>
            </Pressable>
          </View>
          <View style={styles.btnRow}>
            <Pressable
              style={[styles.gridBtn, styles.sotBtn]}
              onPress={() => openQuickLocation(1, 'sot')}
            >
              <Text style={styles.gridBtnTextSmall}>SOT</Text>
            </Pressable>
            <Pressable
              style={[styles.gridBtn, styles.shotBtn]}
              onPress={() => openQuickLocation(1, 'shot')}
            >
              <Text style={styles.gridBtnTextSmall}>SHOT</Text>
            </Pressable>
          </View>
        </View>
      </View>

      <View style={[styles.column, styles.middleColumn]}>
        <View style={styles.clockBox}>
          <Text style={styles.clockText}>{hasKickedOff ? formatClock(clockDisplayMs) : '--:--'}</Text>
          {hasKickedOff && !isClockRunning && (
            <Text style={styles.clockPausedLabel}>Paused</Text>
          )}
          {hasKickedOff && (
            <Pressable hitSlop={8} onPress={handleResetClock}>
              <Text style={styles.resetClockText}>⟲ Reset clock</Text>
            </Pressable>
          )}
        </View>

        {!hasKickedOff && (
          <Pressable style={styles.kickoffBtn} onPress={handleKickoff}>
            <Text style={styles.kickoffBtnText}>Kick-off</Text>
          </Pressable>
        )}

        {hasKickedOff && isClockRunning && (
          <Pressable style={styles.pauseBtn} onPress={handlePause}>
            <Text style={styles.pauseBtnText}>⏸ Pause</Text>
          </Pressable>
        )}

        {hasKickedOff && !isClockRunning && (
          <View style={styles.pauseRow}>
            <Pressable style={[styles.resumeBtn, styles.colFlex]} onPress={handleResume}>
              <Text style={styles.resumeBtnText}>▶ Resume</Text>
            </Pressable>
            {match.half === 1 && (
              <Pressable style={[styles.secondHalfBtn, styles.colFlex]} onPress={handleSecondHalf}>
                <Text style={styles.secondHalfBtnText}>2nd half</Text>
              </Pressable>
            )}
          </View>
        )}

        <Pressable style={styles.undoBtn} onPress={handleUndo}>
          <Text style={styles.undoBtnText}>↺ Undo</Text>
        </Pressable>

        <Text style={styles.recentLabel}>Recent events</Text>
        <ScrollView style={styles.recentList}>
          {events.length === 0 && <Text style={styles.noEvents}>No events yet</Text>}
          {events.map((e) => {
            const teamName = e.team === 1 ? match.team1 : match.team2;
            const descriptor = e.player_name
              ? `${e.player_name}${e.player_jersey ? ` #${e.player_jersey}` : ''}`
              : 'Tap to annotate';
            return (
              <Pressable
                key={e.id}
                style={styles.eventRow}
                onPress={() => setAnnotateEvent(e)}
              >
                <Text style={styles.eventIcon}>{eventIcon(e)}</Text>
                <View style={styles.eventInfo}>
                  <Text style={styles.eventTeam}>{teamName}</Text>
                  <View style={styles.eventPlayerRow}>
                    {!e.annotated && <View style={styles.dot} />}
                    <Text style={styles.eventPlayer} numberOfLines={1}>
                      {descriptor}
                    </Text>
                  </View>
                </View>
                <TextInput
                  key={`${e.id}-${e.minute}`}
                  defaultValue={e.minute !== null ? String(e.minute) : ''}
                  onEndEditing={(ev) => handleMinuteEdit(e, ev.nativeEvent.text)}
                  onStartShouldSetResponder={() => true}
                  keyboardType="number-pad"
                  placeholder="min"
                  placeholderTextColor={colors.textMuted}
                  style={styles.minuteInput}
                />
                <Pressable
                  hitSlop={8}
                  onPress={(ev) => {
                    ev.stopPropagation();
                    handleDeleteEvent(e);
                  }}
                  style={styles.deleteX}
                >
                  <Text style={styles.deleteXText}>✕</Text>
                </Pressable>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.bottomActions}>
          <Pressable style={[styles.finishBtn, { flex: 2 }]} onPress={handleFinish}>
            <Text style={styles.finishBtnText}>Finish match</Text>
          </Pressable>
          <Pressable style={[styles.exitBtn, { flex: 1 }]} onPress={handleExit}>
            <Text style={styles.exitBtnText}>Exit</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.column}>
        <Text style={styles.teamName} numberOfLines={1}>
          {match.team2}
        </Text>
        <View style={styles.btnGrid}>
          <View style={styles.btnRow}>
            <Pressable
              style={[styles.gridBtn, styles.goalBtn, { backgroundColor: colors.team2 }]}
              onPress={() => handleGoal(2)}
            >
              <Text style={styles.gridBtnText}>GOAL</Text>
            </Pressable>
          </View>
          <View style={styles.btnRow}>
            <Pressable
              style={[styles.gridBtn, styles.yellowBtn]}
              onPress={() => openQuickLocation(2, 'card', 'yellow')}
            >
              <Text style={styles.gridBtnTextSmall}>YELLOW</Text>
            </Pressable>
            <Pressable
              style={[styles.gridBtn, styles.redBtn]}
              onPress={() => openQuickLocation(2, 'card', 'red')}
            >
              <Text style={[styles.gridBtnTextSmall, styles.redBtnText]}>RED</Text>
            </Pressable>
          </View>
          <View style={styles.btnRow}>
            <Pressable
              style={[styles.gridBtn, styles.sotBtn]}
              onPress={() => openQuickLocation(2, 'sot')}
            >
              <Text style={styles.gridBtnTextSmall}>SOT</Text>
            </Pressable>
            <Pressable
              style={[styles.gridBtn, styles.shotBtn]}
              onPress={() => openQuickLocation(2, 'shot')}
            >
              <Text style={styles.gridBtnTextSmall}>SHOT</Text>
            </Pressable>
          </View>
        </View>
      </View>

      {toast && (
        <View style={styles.toast}>
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      )}

      <AnnotateSheet
        visible={!!annotateEvent}
        event={annotateEvent}
        match={match}
        onClose={() => setAnnotateEvent(null)}
        onSaved={async () => {
          setAnnotateEvent(null);
          await load();
        }}
        onDeleted={async () => {
          setAnnotateEvent(null);
          await load();
        }}
      />

      <QuickLocationModal
        visible={!!quickEvent}
        title={
          quickEvent
            ? `${eventLabel({
                event_type: quickEvent.type,
                card_type: quickEvent.cardType ?? null,
              })} — ${quickEvent.team === 1 ? match.team1 : match.team2}`
            : ''
        }
        attackingLabel={quickEvent ? (quickEvent.team === 1 ? match.team1 : match.team2) : ''}
        markerColor={
          quickEvent?.type === 'card'
            ? quickEvent.cardType === 'red'
              ? colors.red
              : colors.yellow
            : colors.accent
        }
        onPick={handleQuickPick}
        onCancel={() => setQuickEvent(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  loadingText: { color: colors.text },
  container: { flex: 1, flexDirection: 'row', backgroundColor: colors.bg },
  column: { flex: 1, padding: 10, justifyContent: 'center', alignItems: 'center', gap: 8 },
  middleColumn: { flex: 1.3, justifyContent: 'flex-start', paddingTop: 8 },
  teamName: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 2,
  },
  btnGrid: { width: '92%', gap: 8 },
  btnRow: { flexDirection: 'row', gap: 8 },
  pauseRow: { flexDirection: 'row', gap: 8, width: '100%', marginBottom: 5 },
  colFlex: { flex: 1 },
  gridBtn: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goalBtn: { height: 56 },
  yellowBtn: { backgroundColor: colors.yellow },
  redBtn: { backgroundColor: colors.red },
  redBtnText: { color: '#fff' },
  sotBtn: { backgroundColor: colors.accentDark, height: 42 },
  shotBtn: { backgroundColor: colors.surfaceAlt, height: 42, borderWidth: 1, borderColor: colors.border },
  gridBtnText: { color: '#06240F', fontSize: 16, fontWeight: '900', letterSpacing: 1 },
  gridBtnTextSmall: { color: colors.text, fontSize: 12, fontWeight: '800', letterSpacing: 1 },
  scoreboard: { alignItems: 'center', marginBottom: 10 },
  scoreText: { color: colors.text, fontSize: 24, fontWeight: '900' },
  halfLabel: { color: colors.textMuted, fontSize: 12, marginTop: 1 },
  clockBox: { alignItems: 'center', marginBottom: 6 },
  clockText: { color: colors.text, fontSize: 30, fontWeight: '900', fontVariant: ['tabular-nums'] },
  clockPausedLabel: { color: colors.warn, fontSize: 11, fontWeight: '700', marginTop: -2 },
  resetClockText: { color: colors.textMuted, fontSize: 11, fontWeight: '600', marginTop: 3 },
  kickoffBtn: {
    backgroundColor: colors.accent,
    paddingVertical: 10,
    borderRadius: 10,
    width: '100%',
    alignItems: 'center',
    marginBottom: 5,
  },
  kickoffBtnText: { color: '#06240F', fontWeight: '800', fontSize: 14 },
  pauseBtn: {
    backgroundColor: colors.warn,
    paddingVertical: 8,
    borderRadius: 10,
    width: '100%',
    alignItems: 'center',
    marginBottom: 5,
  },
  pauseBtnText: { color: '#2A1700', fontWeight: '800', fontSize: 13 },
  resumeBtn: {
    backgroundColor: colors.accent,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: 'center',
  },
  resumeBtnText: { color: '#06240F', fontWeight: '800', fontSize: 13 },
  secondHalfBtn: {
    backgroundColor: colors.surfaceAlt,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  secondHalfBtnText: { color: colors.text, fontWeight: '800', fontSize: 13 },
  undoBtn: {
    backgroundColor: colors.surfaceAlt,
    paddingVertical: 6,
    borderRadius: 10,
    width: '100%',
    alignItems: 'center',
    marginBottom: 5,
  },
  undoBtnText: { color: colors.text, fontWeight: '700', fontSize: 12 },
  recentLabel: { color: colors.textMuted, fontSize: 11, fontWeight: '700', marginBottom: 2 },
  recentList: { flex: 1, width: '100%' },
  noEvents: { color: colors.textMuted, fontSize: 12, textAlign: 'center', marginTop: 10 },
  eventRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 10,
    padding: 8,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 8,
  },
  eventIcon: { fontSize: 16 },
  eventInfo: { flex: 1 },
  eventTeam: { color: colors.text, fontSize: 12, fontWeight: '700' },
  eventPlayerRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 1 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.warn },
  eventPlayer: { color: colors.textMuted, fontSize: 11, flexShrink: 1 },
  minuteInput: {
    width: 40,
    height: 28,
    backgroundColor: colors.surfaceAlt,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.text,
    fontSize: 12,
    textAlign: 'center',
    paddingVertical: 0,
    paddingHorizontal: 2,
  },
  deleteX: { paddingHorizontal: 6, paddingVertical: 4 },
  deleteXText: { color: colors.danger, fontSize: 12, fontWeight: '700' },
  bottomActions: { width: '100%', flexDirection: 'row', gap: 6, marginTop: 6 },
  finishBtn: {
    backgroundColor: colors.accent,
    paddingVertical: 9,
    borderRadius: 10,
    alignItems: 'center',
  },
  finishBtnText: { color: '#06240F', fontWeight: '800', fontSize: 13 },
  exitBtn: {
    backgroundColor: colors.surfaceAlt,
    paddingVertical: 9,
    borderRadius: 10,
    alignItems: 'center',
  },
  exitBtnText: { color: colors.textMuted, fontWeight: '700', fontSize: 13 },
  toast: {
    position: 'absolute',
    bottom: 20,
    alignSelf: 'center',
    backgroundColor: 'rgba(0,0,0,0.85)',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 20,
  },
  toastText: { color: '#fff', fontSize: 13, fontWeight: '600' },
});
