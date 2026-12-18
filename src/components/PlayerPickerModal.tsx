import React, { useState } from 'react';
import { Modal, View, Text, TextInput, Pressable, StyleSheet, ScrollView } from 'react-native';
import type { Player } from '../types';
import { colors } from '../theme';

interface Props {
  visible: boolean;
  title: string;
  squad: Player[];
  allowNone?: boolean;
  noneLabel?: string;
  onSelectPlayer: (player: Player) => void;
  onSelectManual: (name: string, jersey: number | null) => void;
  onSelectNone?: () => void;
  onClose: () => void;
}

export default function PlayerPickerModal({
  visible,
  title,
  squad,
  allowNone,
  noneLabel = 'No assist',
  onSelectPlayer,
  onSelectManual,
  onSelectNone,
  onClose,
}: Props) {
  const [manualMode, setManualMode] = useState(false);
  const [manualName, setManualName] = useState('');
  const [manualJersey, setManualJersey] = useState('');

  const close = () => {
    setManualMode(false);
    setManualName('');
    setManualJersey('');
    onClose();
  };

  const handleManualSave = () => {
    if (!manualName.trim()) return;
    const jerseyNum = manualJersey.trim() ? parseInt(manualJersey, 10) : null;
    onSelectManual(manualName.trim(), jerseyNum !== null && !isNaN(jerseyNum) ? jerseyNum : null);
    close();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <Pressable style={styles.backdrop} onPress={close}>
        <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
          <Text style={styles.title}>{title}</Text>
          {!manualMode ? (
            <>
              <ScrollView style={styles.list}>
                {allowNone && (
                  <Pressable
                    style={styles.row}
                    onPress={() => {
                      onSelectNone?.();
                      close();
                    }}
                  >
                    <Text style={styles.rowText}>{noneLabel}</Text>
                  </Pressable>
                )}
                {squad.map((p) => (
                  <Pressable
                    key={p.id}
                    style={styles.row}
                    onPress={() => {
                      onSelectPlayer(p);
                      close();
                    }}
                  >
                    <Text style={styles.rowText}>
                      #{p.jersey} {p.name}
                    </Text>
                  </Pressable>
                ))}
                {squad.length === 0 && (
                  <Text style={styles.empty}>No squad entered yet.</Text>
                )}
              </ScrollView>
              <Pressable style={styles.manualBtn} onPress={() => setManualMode(true)}>
                <Text style={styles.manualBtnText}>Type manually instead</Text>
              </Pressable>
              <Pressable style={styles.cancelBtn} onPress={close}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </Pressable>
            </>
          ) : (
            <>
              <TextInput
                style={styles.input}
                placeholder="Name"
                placeholderTextColor={colors.textMuted}
                value={manualName}
                onChangeText={setManualName}
                autoFocus
              />
              <TextInput
                style={styles.input}
                placeholder="Jersey # (optional)"
                placeholderTextColor={colors.textMuted}
                value={manualJersey}
                onChangeText={setManualJersey}
                keyboardType="number-pad"
              />
              <View style={styles.actionsRow}>
                <Pressable style={styles.backBtn} onPress={() => setManualMode(false)}>
                  <Text style={styles.backBtnText}>Back</Text>
                </Pressable>
                <Pressable style={styles.useBtn} onPress={handleManualSave}>
                  <Text style={styles.useBtnText}>Use</Text>
                </Pressable>
              </View>
            </>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheet: {
    width: '80%',
    maxWidth: 360,
    maxHeight: '75%',
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
  },
  title: { color: colors.text, fontSize: 14, fontWeight: '800', marginBottom: 8 },
  list: { maxHeight: 220 },
  row: { paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: colors.border },
  rowText: { color: colors.text, fontSize: 13 },
  empty: { color: colors.textMuted, fontSize: 12, fontStyle: 'italic', paddingVertical: 8 },
  manualBtn: { paddingVertical: 9 },
  manualBtnText: { color: colors.accent, fontSize: 13, fontWeight: '700' },
  cancelBtn: {
    marginTop: 4,
    paddingVertical: 9,
    borderRadius: 8,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
  },
  cancelBtnText: { color: colors.textMuted, fontSize: 13, fontWeight: '600' },
  input: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 9,
    color: colors.text,
    fontSize: 13,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 8,
  },
  actionsRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  backBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 8,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
  },
  backBtnText: { color: colors.textMuted, fontSize: 13, fontWeight: '600' },
  useBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 8,
    backgroundColor: colors.accent,
    alignItems: 'center',
  },
  useBtnText: { color: '#06240F', fontSize: 13, fontWeight: '700' },
});
