# Testing checklist

Run through this before relying on the app at the tournament.

## Offline recording (airplane mode)

- [ ] Turn on airplane mode.
- [ ] Open the app, go to Fixtures, tap a "Not started" match, confirm "Start".
- [ ] Confirm the Match screen opens in landscape, the status bar and Android
      navigation bar are hidden, and the screen stays awake without you
      touching it.
- [ ] Tap "Kick-off". Tap GOAL / CARD several times for both teams with no
      lag and no popup — each tap should show a brief toast and update the
      score/recent list instantly.
- [ ] Tap "Start 2nd half" partway through and confirm the half label updates
      and new events use 2nd-half minute math (45+).
- [ ] Tap a recent event row, fill in the Annotate sheet (scorer, assist,
      goal type, pitch location), Save. Confirm the orange "not annotated"
      dot disappears and the row shows the player name.
- [ ] Tap the ✕ on an event row, confirm the delete confirmation, delete it,
      and confirm the score updates if it was a goal.
- [ ] Tap "Undo" and confirm the most recent event is removed with a toast.
- [ ] Press the Android hardware back button — confirm it does **nothing**
      while on the Match screen.
- [ ] Tap "Finish match", confirm the score shown in the dialog is correct,
      confirm, and confirm you land back on Fixtures with the match now
      "Finished" and the score shown.
- [ ] Tap the finished fixture again, confirm the "Reopen?" dialog, reopen
      it, and confirm all events and the score are exactly as left.

## Kill and reopen mid-match (no data loss)

- [ ] Start a different match, record 2-3 events, then force-close the app
      from the Android recent-apps switcher (do not use the in-app Exit).
- [ ] Reopen the app. The match should still show "In progress" with every
      event you recorded still present and the score correct.

## Sync to Google Sheet

- [ ] Complete `SETUP.md` once (script deployed, `src/config.ts` filled in).
- [ ] With airplane mode still on, confirm Fixtures shows "N pending".
- [ ] Turn on Wi-Fi/mobile data. Within ~60 seconds (or tap "Sync now"),
      confirm the pending count drops and "All synced" appears.
- [ ] Open the Google Sheet. Confirm the match appears in the "Matches" tab
      and every recorded event appears as its own row in "Events", with the
      correct team names, minutes, and scorer/assist info you entered.
- [ ] Go back into the app, delete one event and edit another's minute.
      Confirm that after the next sync, the deleted event's row disappears
      from "Events" and the edited row's minute updates in the Sheet.

## Misc edge cases

- [ ] Add a custom fixture from the "+ Add fixture" button and confirm it
      appears in the list immediately with the next match number.
- [ ] Finish a match with 0 events recorded — confirm it doesn't crash and
      shows a 0-0 draw.
- [ ] In Squads, add a player, confirm the name field refocuses automatically
      for fast repeated entry, and confirm adding a duplicate jersey number
      for the same team shows an error instead of saving.
- [ ] Record an own goal, confirm the scorer picker shows the *opposing*
      team's squad, and confirm it credits the correct team's score.
