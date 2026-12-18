import React, { useMemo, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { colors } from '../theme';

interface Props {
  visible: boolean;
  teamSuggestions: string[];
  onClose: () => void;
  onSave: (team1: string, team2: string, scheduled: string | null) => void;
}

export default function AddFixtureModal({ visible, teamSuggestions, onClose, onSave }: Props) {
  const [team1, setTeam1] = useState('');
  const [team2, setTeam2] = useState('');
  const [scheduled, setScheduled] = useState('');
  const [focusField, setFocusField] = useState<'team1' | 'team2' | null>(null);

  const suggestions1 = useMemo(
    () =>
      team1.length > 0
        ? teamSuggestions.filter((t) => t.toLowerCase().includes(team1.toLowerCase())).slice(0, 5)
        : [],
    [team1, teamSuggestions]
  );
  const suggestions2 = useMemo(
    () =>
      team2.length > 0
        ? teamSuggestions.filter((t) => t.toLowerCase().includes(team2.toLowerCase())).slice(0, 5)
        : [],
    [team2, teamSuggestions]
  );

  const reset = () => {
    setTeam1('');
    setTeam2('');
    setScheduled('');
    setFocusField(null);
  };

  const canSave = team1.trim().length > 0 && team2.trim().length > 0;

  const handleSave = () => {
    if (!canSave) return;
    onSave(team1.trim(), team2.trim(), scheduled.trim() || null);
    reset();
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={handleClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <View style={styles.sheet}>
          <Text style={styles.title}>Add fixture</Text>

          <Text style={styles.label}>Team 1</Text>
          <TextInput
            style={styles.input}
            value={team1}
            onChangeText={setTeam1}
            onFocus={() => setFocusField('team1')}
            placeholder="Team 1 name"
            placeholderTextColor={colors.textMuted}
          />
          {focusField === 'team1' && suggestions1.length > 0 && (
            <View style={styles.suggestBox}>
              {suggestions1.map((s) => (
                <Pressable key={s} onPress={() => setTeam1(s)} style={styles.suggestRow}>
                  <Text style={styles.suggestText}>{s}</Text>
                </Pressable>
              ))}
            </View>
          )}

          <Text style={styles.label}>Team 2</Text>
          <TextInput
            style={styles.input}
            value={team2}
            onChangeText={setTeam2}
            onFocus={() => setFocusField('team2')}
            placeholder="Team 2 name"
            placeholderTextColor={colors.textMuted}
          />
          {focusField === 'team2' && suggestions2.length > 0 && (
            <View style={styles.suggestBox}>
              {suggestions2.map((s) => (
                <Pressable key={s} onPress={() => setTeam2(s)} style={styles.suggestRow}>
                  <Text style={styles.suggestText}>{s}</Text>
                </Pressable>
              ))}
            </View>
          )}

          <Text style={styles.label}>Time (optional)</Text>
          <TextInput
            style={styles.input}
            value={scheduled}
            onChangeText={setScheduled}
            placeholder="e.g. 4:00 PM"
            placeholderTextColor={colors.textMuted}
          />

          <View style={styles.actions}>
            <Pressable style={[styles.btn, styles.cancelBtn]} onPress={handleClose}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
            <Pressable
              style={[styles.btn, styles.saveBtn, !canSave && styles.saveBtnDisabled]}
              onPress={handleSave}
              disabled={!canSave}
            >
              <Text style={styles.saveText}>Save</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 32,
  },
  title: { color: colors.text, fontSize: 20, fontWeight: '700', marginBottom: 16 },
  label: { color: colors.textMuted, fontSize: 13, marginBottom: 6, marginTop: 12 },
  input: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: colors.text,
    fontSize: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  suggestBox: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: 10,
    marginTop: 4,
    overflow: 'hidden',
  },
  suggestRow: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  suggestText: { color: colors.text, fontSize: 14 },
  actions: { flexDirection: 'row', marginTop: 24, gap: 12 },
  btn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  cancelBtn: { backgroundColor: colors.surfaceAlt },
  cancelText: { color: colors.textMuted, fontWeight: '600', fontSize: 15 },
  saveBtn: { backgroundColor: colors.accent },
  saveBtnDisabled: { opacity: 0.4 },
  saveText: { color: '#06240F', fontWeight: '700', fontSize: 15 },
});
