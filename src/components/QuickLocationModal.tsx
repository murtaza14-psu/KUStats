import React from 'react';
import { Modal, View, Text, Pressable, StyleSheet } from 'react-native';
import PitchPicker, { PitchPoint } from './PitchPicker';
import { colors } from '../theme';

interface Props {
  visible: boolean;
  title: string;
  attackingLabel: string;
  markerColor?: string;
  // Fires the instant the pitch is tapped — the caller records the event and
  // closes this modal right away, there's no separate Save step.
  onPick: (point: PitchPoint) => void;
  onCancel: () => void;
}

export default function QuickLocationModal({
  visible,
  title,
  attackingLabel,
  markerColor,
  onPick,
  onCancel,
}: Props) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>Tap the pitch to record the location</Text>
          <PitchPicker
            attackingLabel={attackingLabel}
            value={null}
            onChange={(point) => {
              if (point) onPick(point);
            }}
            markerColor={markerColor}
          />
          <Pressable style={styles.cancelBtn} onPress={onCancel}>
            <Text style={styles.cancelBtnText}>Cancel</Text>
          </Pressable>
        </View>
      </View>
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
    width: '40%',
    maxWidth: 320,
    maxHeight: '88%',
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 10,
  },
  title: { color: colors.text, fontSize: 13, fontWeight: '800', marginBottom: 2 },
  subtitle: { color: colors.textMuted, fontSize: 11, marginBottom: 6 },
  cancelBtn: {
    marginTop: 8,
    paddingVertical: 9,
    borderRadius: 8,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
  },
  cancelBtnText: { color: colors.textMuted, fontSize: 13, fontWeight: '600' },
});
