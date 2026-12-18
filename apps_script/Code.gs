// ====== CONFIGURE THIS ======
var SECRET = 'PASTE_YOUR_SECRET_HERE';
// =============================

var MATCHES_HEADERS = [
  'id', 'match_no', 'team1', 'team2', 'scheduled', 'status',
  'team1_score', 'team2_score', 'result', 'updated_at'
];

var EVENTS_HEADERS = [
  'id', 'match_id', 'match_no', 'team1', 'team2', 'team_credited', 'team_name',
  'event_type', 'minute', 'half', 'player_name', 'player_jersey',
  'assist_name', 'assist_jersey', 'goal_type', 'card_type',
  'x', 'y', 'assist_x', 'assist_y', 'created_at', 'updated_at'
];

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var body = JSON.parse(e.postData.contents);
    if (!body || body.secret !== SECRET) {
      return jsonResponse({ ok: false, error: 'bad secret' });
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var matchesSheet = getOrCreateSheet(ss, 'Matches', MATCHES_HEADERS);
    var eventsSheet = getOrCreateSheet(ss, 'Events', EVENTS_HEADERS);

    var matchIds = upsertRows(matchesSheet, MATCHES_HEADERS, body.matches || []);
    var eventIds = upsertOrDeleteEventRows(eventsSheet, EVENTS_HEADERS, body.events || []);

    return jsonResponse({ ok: true, matchIds: matchIds, eventIds: eventIds });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function getOrCreateSheet(ss, name, headers) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  }
  return sheet;
}

function readIdColumn(sheet) {
  var lastRow = sheet.getLastRow();
  var map = {}; // id -> row index (1-based, includes header offset)
  if (lastRow < 2) return map;
  var ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) {
    var id = ids[i][0];
    if (id) map[id] = i + 2;
  }
  return map;
}

function rowFromObject(obj, headers) {
  return headers.map(function (h) {
    var v = obj[h];
    if (v === undefined || v === null) return '';
    return v;
  });
}

function upsertRows(sheet, headers, items) {
  if (items.length === 0) return [];
  var idMap = readIdColumn(sheet);
  var appendRows = [];
  var ids = [];

  items.forEach(function (item) {
    var row = rowFromObject(item, headers);
    ids.push(item.id);
    var existingRow = idMap[item.id];
    if (existingRow) {
      sheet.getRange(existingRow, 1, 1, headers.length).setValues([row]);
    } else {
      appendRows.push(row);
    }
  });

  if (appendRows.length > 0) {
    var startRow = sheet.getLastRow() + 1;
    sheet.getRange(startRow, 1, appendRows.length, headers.length).setValues(appendRows);
  }

  return ids;
}

function upsertOrDeleteEventRows(sheet, headers, items) {
  if (items.length === 0) return [];
  var idMap = readIdColumn(sheet);
  var appendRows = [];
  var ids = [];
  var rowsToDelete = [];

  items.forEach(function (item) {
    ids.push(item.id);
    var existingRow = idMap[item.id];
    if (item.deleted) {
      if (existingRow) rowsToDelete.push(existingRow);
      return;
    }
    var row = rowFromObject(item, headers);
    if (existingRow) {
      sheet.getRange(existingRow, 1, 1, headers.length).setValues([row]);
    } else {
      appendRows.push(row);
    }
  });

  if (appendRows.length > 0) {
    var startRow = sheet.getLastRow() + 1;
    sheet.getRange(startRow, 1, appendRows.length, headers.length).setValues(appendRows);
  }

  // Delete rows bottom-up so row indices stay valid.
  rowsToDelete.sort(function (a, b) { return b - a; });
  rowsToDelete.forEach(function (rowIndex) {
    sheet.deleteRow(rowIndex);
  });

  return ids;
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}
