import React, { useCallback, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  FlatList,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import type { TextInputInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import {
  addPlayer,
  deletePlayer,
  getPlayers,
  getTeamNames,
  updatePlayer,
} from '../../src/db';
import type { Player } from '../../src/types';
import { colors } from '../../src/theme';

// Height of the floating tab bar + its bottom offset (see (tabs)/_layout.tsx),
// so content never ends up hidden behind it.
const TAB_BAR_CLEARANCE = 90;

export default function SquadsScreen() {
  const insets = useSafeAreaInsets();
  const [teamNames, setTeamNames] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [selectedTeam, setSelectedTeam] = useState<string | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);

  const [name, setName] = useState('');
  const [jersey, setJersey] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const nameInputRef = useRef<TextInputInstance>(null);

  const loadTeams = useCallback(async () => {
    const names = await getTeamNames();
    setTeamNames(names);
  }, []);

  const loadPlayers = useCallback(async (team: string) => {
    const p = await getPlayers(team);
    setPlayers(p);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadTeams();
      if (selectedTeam) loadPlayers(selectedTeam);
    }, [loadTeams, loadPlayers, selectedTeam])
  );

  const selectTeam = (team: string) => {
    setSelectedTeam(team);
    setSearch('');
    loadPlayers(team);
    resetForm();
  };

  const resetForm = () => {
    setName('');
    setJersey('');
    setEditingId(null);
  };

  const handleSave = async () => {
    if (!selectedTeam) return;
    const trimmedName = name.trim();
    const jerseyNum = parseInt(jersey, 10);
    if (!trimmedName || isNaN(jerseyNum)) {
      Alert.alert('Missing info', 'Enter both a name and a jersey number.');
      return;
    }
    const result = editingId
      ? await updatePlayer(editingId, trimmedName, jerseyNum)
      : await addPlayer(selectedTeam, trimmedName, jerseyNum);
    if (!result.ok) {
      Alert.alert('Duplicate jersey', result.error);
      return;
    }
    resetForm();
    await loadPlayers(selectedTeam);
    nameInputRef.current?.focus();
  };

  const handleEdit = (player: Player) => {
    setEditingId(player.id);
    setName(player.name);
    setJersey(String(player.jersey));
    nameInputRef.current?.focus();
  };

  const handleDelete = (player: Player) => {
    Alert.alert('Delete player?', player.name, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deletePlayer(player.id);
          if (selectedTeam) await loadPlayers(selectedTeam);
          if (editingId === player.id) resetForm();
        },
      },
    ]);
  };

  const filteredTeams = teamNames.filter((t) =>
    t.toLowerCase().includes(search.toLowerCase())
  );
  const exactMatch = teamNames.some((t) => t.toLowerCase() === search.trim().toLowerCase());

  if (!selectedTeam) {
    return (
      <View style={[styles.container, { paddingTop: insets.top + 16 }]}>
        <Text style={styles.title}>Squads</Text>
        <TextInput
          style={styles.searchInput}
          placeholder="Search or add a team…"
          placeholderTextColor={colors.textMuted}
          value={search}
          onChangeText={setSearch}
        />
        <FlatList
          data={filteredTeams}
          keyExtractor={(t) => t}
          style={styles.list}
          contentContainerStyle={{ paddingBottom: insets.bottom + TAB_BAR_CLEARANCE }}
          renderItem={({ item }) => (
            <Pressable style={styles.teamRow} onPress={() => selectTeam(item)}>
              <Text style={styles.teamRowText}>{item}</Text>
            </Pressable>
          )}
          ListFooterComponent={
            search.trim().length > 0 && !exactMatch ? (
              <Pressable style={styles.addTeamRow} onPress={() => selectTeam(search.trim())}>
                <Text style={styles.addTeamText}>+ Add team "{search.trim()}"</Text>
              </Pressable>
            ) : undefined
          }
        />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={[styles.container, { paddingTop: insets.top + 16 }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={insets.top}
    >
      <View style={styles.teamHeader}>
        <Pressable onPress={() => setSelectedTeam(null)}>
          <Text style={styles.back}>‹ Teams</Text>
        </Pressable>
        <Text style={styles.title} numberOfLines={1}>
          {selectedTeam}
        </Text>
      </View>

      <FlatList
        data={players}
        keyExtractor={(p) => p.id}
        style={styles.list}
        contentContainerStyle={{ paddingBottom: 12 }}
        ListEmptyComponent={<Text style={styles.empty}>No players yet.</Text>}
        renderItem={({ item }) => (
          <View style={styles.playerRow}>
            <View style={styles.jerseyCircle}>
              <Text style={styles.jerseyText}>{item.jersey}</Text>
            </View>
            <Text style={styles.playerName}>{item.name}</Text>
            <Pressable onPress={() => handleEdit(item)} style={styles.smallBtn}>
              <Text style={styles.smallBtnText}>Edit</Text>
            </Pressable>
            <Pressable onPress={() => handleDelete(item)} style={styles.smallBtnDanger}>
              <Text style={styles.smallBtnDangerText}>Delete</Text>
            </Pressable>
          </View>
        )}
      />

      <View style={[styles.form, { paddingBottom: insets.bottom + TAB_BAR_CLEARANCE }]}>
        <TextInput
          ref={nameInputRef}
          style={[styles.input, { flex: 2 }]}
          placeholder="Player name"
          placeholderTextColor={colors.textMuted}
          value={name}
          onChangeText={setName}
        />
        <TextInput
          style={[styles.input, { flex: 1 }]}
          placeholder="#"
          placeholderTextColor={colors.textMuted}
          keyboardType="number-pad"
          value={jersey}
          onChangeText={setJersey}
        />
        <Pressable style={styles.saveBtn} onPress={handleSave}>
          <Text style={styles.saveBtnText}>{editingId ? 'Update' : 'Add'}</Text>
        </Pressable>
        {editingId && (
          <Pressable style={styles.cancelEditBtn} onPress={resetForm}>
            <Text style={styles.cancelEditText}>✕</Text>
          </Pressable>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: 20 },
  list: { flex: 1 },
  title: { color: colors.text, fontSize: 24, fontWeight: '800', marginBottom: 12, flexShrink: 1 },
  searchInput: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: colors.text,
    fontSize: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  teamRow: {
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  teamRowText: { color: colors.text, fontSize: 16 },
  addTeamRow: { paddingVertical: 16 },
  addTeamText: { color: colors.accent, fontSize: 15, fontWeight: '600' },
  teamHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  back: { color: colors.accent, fontSize: 16, fontWeight: '600' },
  empty: { color: colors.textMuted, textAlign: 'center', marginTop: 40 },
  playerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 10,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  jerseyCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  jerseyText: { color: colors.accent, fontWeight: '700', fontSize: 13 },
  playerName: { color: colors.text, fontSize: 15, flex: 1 },
  smallBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, backgroundColor: colors.surfaceAlt },
  smallBtnText: { color: colors.text, fontSize: 12, fontWeight: '600' },
  smallBtnDanger: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, backgroundColor: 'rgba(235,87,87,0.15)' },
  smallBtnDangerText: { color: colors.danger, fontSize: 12, fontWeight: '600' },
  form: {
    flexDirection: 'row',
    gap: 8,
    paddingTop: 12,
    alignItems: 'center',
  },
  input: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
    color: colors.text,
    fontSize: 15,
    borderWidth: 1,
    borderColor: colors.border,
  },
  saveBtn: {
    backgroundColor: colors.accent,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 10,
  },
  saveBtnText: { color: '#06240F', fontWeight: '700' },
  cancelEditBtn: {
    paddingHorizontal: 10,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: colors.surfaceAlt,
  },
  cancelEditText: { color: colors.textMuted, fontWeight: '700' },
});
