import React, { useEffect, useState } from 'react';
import { Modal, View, Text, Pressable, StyleSheet } from 'react-native';
import PitchPicker, { PitchPoint } from './PitchPicker';
import { colors } from '../theme';

interface Props {
  visible: boolean;
  title: string;
  attackingLabel: string;
  value: PitchPoint | null;
  markerColor?: string;
  onSave: (point: PitchPoint | null) => void;
  onClose: () => void;
}

export default function LocationPickerModal({
  visible,
  title,
  attackingLabel,
  value,
  markerColor,
  onSave,
  onClose,
}: Props) {
  const [point, setPoint] = useState<PitchPoint | null>(value);

  useEffect(() => {
    if (visible) setPoint(value);
  }, [visible, value]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <Text style={styles.title}>{title}</Text>
          <PitchPicker
            attackingLabel={attackingLabel}
            value={point}
            onChange={setPoint}
            markerColor={markerColor}
          />
          <View style={styles.actions}>
            <Pressable style={styles.cancelBtn} onPress={onClose}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </Pressable>
            <Pressable
              style={styles.saveBtn}
              onPress={() => {
                onSave(point);
                onClose();
              }}
            >
              <Text style={styles.saveBtnText}>Save</Text>
            </Pressable>
          </View>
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
  title: { color: colors.text, fontSize: 13, fontWeight: '800', marginBottom: 6 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 8 },
  cancelBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 8,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
  },
  cancelBtnText: { color: colors.textMuted, fontSize: 13, fontWeight: '600' },
  saveBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 8,
    backgroundColor: colors.accent,
    alignItems: 'center',
  },
  saveBtnText: { color: '#06240F', fontSize: 13, fontWeight: '700' },
});
