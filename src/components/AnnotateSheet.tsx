import React, { useEffect, useState } from 'react';
import { Modal, View, Text, TextInput, Pressable, StyleSheet, Alert } from 'react-native';
import { getPlayers, softDeleteEvent, updateEvent } from '../db';
import type { CardType, GoalType, Match, MatchEvent, Player } from '../types';
import { colors } from '../theme';
import type { PitchPoint } from './PitchPicker';
import PlayerPickerModal from './PlayerPickerModal';
import LocationPickerModal from './LocationPickerModal';

interface Props {
  visible: boolean;
  event: MatchEvent | null;
  match: Match | null;
  onClose: () => void;
  onSaved: () => void;
  onDeleted: () => void;
}

const GOAL_TYPES: { key: GoalType; label: string }[] = [
  { key: 'open_play', label: 'Open play' },
  { key: 'penalty', label: 'Penalty' },
  { key: 'set_piece', label: 'Set piece' },
  { key: 'own_goal', label: 'Own goal' },
];

export default function AnnotateSheet({ visible, event, match, onClose, onSaved, onDeleted }: Props) {
  const [goalType, setGoalType] = useState<GoalType>('open_play');
  const [cardType, setCardType] = useState<CardType>('yellow');
  const [minute, setMinute] = useState('');

  const [scorerName, setScorerName] = useState<string | null>(null);
  const [scorerJersey, setScorerJersey] = useState<number | null>(null);
  const [assistName, setAssistName] = useState<string | null>(null);
  const [assistJersey, setAssistJersey] = useState<number | null>(null);

  const [shot, setShot] = useState<PitchPoint | null>(null);
  const [assistLoc, setAssistLoc] = useState<PitchPoint | null>(null);

  const [scorerSquad, setScorerSquad] = useState<Player[]>([]);
  const [assistSquad, setAssistSquad] = useState<Player[]>([]);

  const [scorerPickerOpen, setScorerPickerOpen] = useState(false);
  const [assistPickerOpen, setAssistPickerOpen] = useState(false);
  const [shotLocOpen, setShotLocOpen] = useState(false);
  const [assistLocOpen, setAssistLocOpen] = useState(false);

  const isGoal = event?.event_type === 'goal';
  const isCard = event?.event_type === 'card';
  const isShotEvent = event?.event_type === 'sot' || event?.event_type === 'shot';
  const creditedTeamName = match && event ? (event.team === 1 ? match.team1 : match.team2) : '';
  const opposingTeamName = match && event ? (event.team === 1 ? match.team2 : match.team1) : '';
  const scorerTeamName = isGoal && goalType === 'own_goal' ? opposingTeamName : creditedTeamName;
  const playerFieldLabel = isGoal ? 'Scorer' : isShotEvent ? 'Shooter' : 'Player';
  const eventTitle = isGoal
    ? 'Goal'
    : isCard
    ? 'Card'
    : event?.event_type === 'sot'
    ? 'Shot on target'
    : 'Shot';

  useEffect(() => {
    if (!event) return;
    setGoalType(event.goal_type ?? 'open_play');
    setCardType(event.card_type ?? 'yellow');
    setMinute(event.minute !== null ? String(event.minute) : '');
    setScorerName(event.player_name);
    setScorerJersey(event.player_jersey);
    setAssistName(event.assist_name);
    setAssistJersey(event.assist_jersey);
    setShot(event.x !== null && event.y !== null ? { x: event.x, y: event.y } : null);
    setAssistLoc(
      event.assist_x !== null && event.assist_y !== null
        ? { x: event.assist_x, y: event.assist_y }
        : null
    );
  }, [event?.id]);

  useEffect(() => {
    if (!visible || !match || !event) return;
    const teamForScorer = event.event_type === 'goal' ? scorerTeamName : creditedTeamName;
    getPlayers(teamForScorer).then(setScorerSquad);
    getPlayers(creditedTeamName).then(setAssistSquad);
  }, [visible, match?.id, event?.id, scorerTeamName, creditedTeamName]);

  if (!visible || !event || !match) return null;

  const handleSave = async () => {
    const minuteNum = minute.trim() === '' ? null : parseInt(minute, 10);

    await updateEvent(event.id, {
      minute: minuteNum !== null && isNaN(minuteNum) ? null : minuteNum,
      player_name: scorerName,
      player_jersey: scorerJersey,
      assist_name: isGoal ? assistName : null,
      assist_jersey: isGoal ? assistJersey : null,
      goal_type: isGoal ? goalType : null,
      card_type: isCard ? cardType : null,
      x: shot?.x ?? null,
      y: shot?.y ?? null,
      assist_x: isGoal && assistName ? assistLoc?.x ?? null : null,
      assist_y: isGoal && assistName ? assistLoc?.y ?? null : null,
    });
    onSaved();
  };

  const handleDelete = () => {
    Alert.alert('Delete this event?', '', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await softDeleteEvent(event.id);
          onDeleted();
        },
      },
    ]);
  };

  const scorerLabel = scorerName
    ? `${scorerName}${scorerJersey ? ` #${scorerJersey}` : ''}`
    : 'Select scorer';
  const assistLabel = assistName
    ? `${assistName}${assistJersey ? ` #${assistJersey}` : ''}`
    : 'No assist';

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <Text style={styles.title}>
            {eventTitle} — {creditedTeamName}
          </Text>

          <View style={styles.topRow}>
            <View style={styles.minuteBox}>
              <Text style={styles.label}>Minute</Text>
              <TextInput
                style={styles.minuteInput}
                value={minute}
                onChangeText={setMinute}
                keyboardType="number-pad"
                placeholder="—"
                placeholderTextColor={colors.textMuted}
              />
            </View>
            {(isGoal || isCard) && (
              <View style={styles.chipRow}>
                {isGoal
                  ? GOAL_TYPES.map((g) => (
                      <Pressable
                        key={g.key}
                        onPress={() => setGoalType(g.key)}
                        style={[styles.chip, goalType === g.key && styles.chipActive]}
                      >
                        <Text style={[styles.chipText, goalType === g.key && styles.chipTextActive]}>
                          {g.label}
                        </Text>
                      </Pressable>
                    ))
                  : (
                    <>
                      <Pressable
                        onPress={() => setCardType('yellow')}
                        style={[styles.chip, cardType === 'yellow' && { backgroundColor: colors.yellow }]}
                      >
                        <Text style={[styles.chipText, cardType === 'yellow' && { color: '#3a2d00' }]}>
                          Yellow
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => setCardType('red')}
                        style={[styles.chip, cardType === 'red' && { backgroundColor: colors.red }]}
                      >
                        <Text style={[styles.chipText, cardType === 'red' && { color: '#fff' }]}>
                          Red
                        </Text>
                      </Pressable>
                    </>
                  )}
              </View>
            )}
          </View>

          <View style={styles.twoCol}>
            <Pressable style={[styles.selectBtn, styles.colFlex]} onPress={() => setScorerPickerOpen(true)}>
              <Text style={styles.selectBtnLabel}>
                {playerFieldLabel}
                {isGoal && goalType === 'own_goal' ? ` (${opposingTeamName})` : ''}
              </Text>
              <Text style={styles.selectBtnValue} numberOfLines={1}>
                {scorerLabel} ›
              </Text>
            </Pressable>

            {isGoal && (
              <Pressable style={[styles.selectBtn, styles.colFlex]} onPress={() => setAssistPickerOpen(true)}>
                <Text style={styles.selectBtnLabel}>Assist</Text>
                <Text style={styles.selectBtnValue} numberOfLines={1}>
                  {assistLabel} ›
                </Text>
              </Pressable>
            )}
          </View>

          <View style={styles.twoCol}>
            <Pressable style={[styles.selectBtn, styles.colFlex]} onPress={() => setShotLocOpen(true)}>
              <Text style={styles.selectBtnLabel}>{isGoal || isShotEvent ? 'Shot location' : 'Location'}</Text>
              <Text style={styles.selectBtnValue}>{shot ? 'Set ✓' : 'Not set'} ›</Text>
            </Pressable>

            {isGoal && assistName && (
              <Pressable style={[styles.selectBtn, styles.colFlex]} onPress={() => setAssistLocOpen(true)}>
                <Text style={styles.selectBtnLabel}>Assist location</Text>
                <Text style={styles.selectBtnValue}>{assistLoc ? 'Set ✓' : 'Not set'} ›</Text>
              </Pressable>
            )}
          </View>

          <View style={styles.actions}>
            <Pressable style={[styles.btn, styles.deleteBtn]} onPress={handleDelete}>
              <Text style={styles.deleteBtnText}>Delete</Text>
            </Pressable>
            <Pressable style={[styles.btn, styles.cancelBtn]} onPress={onClose}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </Pressable>
            <Pressable style={[styles.btn, styles.saveBtn]} onPress={handleSave}>
              <Text style={styles.saveBtnText}>Save</Text>
            </Pressable>
          </View>
        </View>
      </View>

      <PlayerPickerModal
        visible={scorerPickerOpen}
        title={`${playerFieldLabel} (${scorerTeamName})`}
        squad={scorerSquad}
        onSelectPlayer={(p) => {
          setScorerName(p.name);
          setScorerJersey(p.jersey);
        }}
        onSelectManual={(name, jersey) => {
          setScorerName(name);
          setScorerJersey(jersey);
        }}
        onClose={() => setScorerPickerOpen(false)}
      />

      <PlayerPickerModal
        visible={assistPickerOpen}
        title={`Assist (${creditedTeamName})`}
        squad={assistSquad}
        allowNone
        noneLabel="No assist"
        onSelectPlayer={(p) => {
          setAssistName(p.name);
          setAssistJersey(p.jersey);
        }}
        onSelectManual={(name, jersey) => {
          setAssistName(name);
          setAssistJersey(jersey);
        }}
        onSelectNone={() => {
          setAssistName(null);
          setAssistJersey(null);
          setAssistLoc(null);
        }}
        onClose={() => setAssistPickerOpen(false)}
      />

      <LocationPickerModal
        visible={shotLocOpen}
        title={`${isGoal || isShotEvent ? 'Shot' : 'Card'} location`}
        attackingLabel={creditedTeamName}
        value={shot}
        markerColor={isGoal || isShotEvent ? colors.accent : cardType === 'red' ? colors.red : colors.yellow}
        onSave={setShot}
        onClose={() => setShotLocOpen(false)}
      />

      <LocationPickerModal
        visible={assistLocOpen}
        title="Assist location"
        attackingLabel={creditedTeamName}
        value={assistLoc}
        markerColor={colors.team1}
        onSave={setAssistLoc}
        onClose={() => setAssistLocOpen(false)}
      />
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheet: {
    width: '62%',
    maxWidth: 560,
    maxHeight: '88%',
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
  },
  title: { color: colors.text, fontSize: 14, fontWeight: '800', marginBottom: 8 },
  topRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginBottom: 8 },
  minuteBox: { alignItems: 'center' },
  label: { color: colors.textMuted, fontSize: 11, marginBottom: 3 },
  minuteInput: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 6,
    color: colors.text,
    fontSize: 13,
    width: 56,
    textAlign: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipRow: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 15 },
  chip: {
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: colors.surfaceAlt,
  },
  chipActive: { backgroundColor: colors.accent },
  chipText: { color: colors.textMuted, fontSize: 11, fontWeight: '600' },
  chipTextActive: { color: '#06240F' },
  twoCol: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  colFlex: { flex: 1, marginBottom: 0 },
  selectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surfaceAlt,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: colors.border,
  },
  selectBtnLabel: { color: colors.textMuted, fontSize: 11 },
  selectBtnValue: { color: colors.text, fontSize: 12, fontWeight: '600', flexShrink: 1, marginLeft: 6 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 2 },
  btn: { flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: 'center' },
  deleteBtn: { backgroundColor: 'rgba(235,87,87,0.15)' },
  deleteBtnText: { color: colors.danger, fontWeight: '700', fontSize: 13 },
  cancelBtn: { backgroundColor: colors.surfaceAlt },
  cancelBtnText: { color: colors.textMuted, fontWeight: '700', fontSize: 13 },
  saveBtn: { backgroundColor: colors.accent },
  saveBtnText: { color: '#06240F', fontWeight: '800', fontSize: 13 },
});
