// ============================================================
//  MASTER TIMETABLE MANAGEMENT — Code.gs
//  Sheet: "Timetable_V3"  |  Helper: "Data"
//  Header-name-driven reads & writes (never positional).
// ============================================================

// ── Sheet & Cache Configuration ──────────────────────────────
var SHEET_NAME      = 'Timetable_V3';
var DATA_SHEET_NAME = 'Data';
var CACHE_TIMETABLE = 'live_timetable_v3';
var CACHE_DROPDOWNS = 'dropdown_options_v4';
var CACHE_TIMELINE  = 'live_timeline_v2';
var CACHE_ACADEMIC_TIMELINE = 'live_academic_timeline_v1';
var TTL_TIMETABLE   = 30;    // seconds
var TTL_DROPDOWNS   = 300;   // 5 minutes
var SHEET_TIMELINE  = 'Timeline';
var SHEET_ACADEMIC_TIMELINE = 'AcademicTimeline';

// External Google Calendars to sync to the Timeline
var EXTERNAL_CALENDAR_IDS = [
  'c_39058cea136c1191d6e58550546744f77d3d9199239d739f5884e573cdb72746@group.calendar.google.com'
];

// Canonical header names expected in both sheets.
// If you rename a column header in the sheet, update it here — nowhere else.
var H = {
  academicYear : 'Academic Year',
  session      : 'Session',
  day          : 'Day',
  programme    : 'Programme',
  semester     : 'Semester',
  faculty      : 'Faculty',
  classCode    : 'Class',
  subject      : 'Subject',
  level        : 'Level',
  section      : 'Section',
  lecturerName : 'Lecturer Name',
  lecturerAbbr : 'Lecturer Abbr',
  modeOfStudy  : 'Mode of Study',
  room         : 'Room'
};

// Timeline Header Names
var TH = {
  academicYear : 'Academic Year',
  programme    : 'Programme',
  semester     : 'Semester',
  faculty      : 'Faculty',
  dateFrom     : 'Date From',
  dateTo       : 'Date To',
  title        : 'Title',
  description  : 'Description',
  targetAudience : 'Target Audience'
};

var ATH = {
  academicYear     : 'Academic Year',
  programme        : 'Programme',
  semester         : 'Semester',
  faculty          : 'Faculty',
  intake           : 'Intake',
  startDate        : 'Start Date',
  teachingWeeks    : 'Teaching Weeks',
  timelineSequence : 'Timeline Sequence'
};

// ── HTML Servicing ────────────────────────────────────────────
function doGet() {
  // IMPORTANT: Google Apps Script requires a public HTTPS URL for the favicon.
  // Using the Google Drive direct download link format:
  var faviconUrl = "https://drive.google.com/uc?id=1Q1IcjKH9Fwxj6WzHS9awtybTGpSKbmd8&export=download&format=png";

  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Master Timetable Dashboard')
    .setFaviconUrl(faviconUrl)
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

// ── Internal: Get Sheet (with clear error if missing) ────────
function getSheet_(name) {
  var ss    = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(name);
  if (sheet) return sheet;
  
  // Fallback: search ignoring case, spaces, and underscores
  var cleanTarget = String(name).toLowerCase().replace(/[_ ]/g, '');
  var allSheets = ss.getSheets();
  for (var i = 0; i < allSheets.length; i++) {
    var sName = allSheets[i].getName();
    var cleanSName = String(sName).toLowerCase().replace(/[_ ]/g, '');
    if (cleanSName === cleanTarget) {
      return allSheets[i];
    }
  }
  
  throw new Error('Sheet not found: "' + name + '". Check spelling and that the sheet exists in this spreadsheet.');
}

// ── Internal: Build {headerText: columnIndex} map ────────────
// Trims whitespace from every header cell so a stray space
// in the sheet never silently breaks a field lookup.
function buildHeaderMap_(sheet) {
  var lastCol = sheet.getLastColumn();
  if (lastCol < 1) return {};
  var headerRow = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  var map = {};
  headerRow.forEach(function(h, i) {
    var key = String(h || '').trim();
    if (key) map[key] = i; // 0-based index
  });
  return map;
}

// ── Internal: Safely read one field from a row array ─────────
function readField_(row, map, headerName) {
  var col = map[headerName];
  if (col === undefined) return '';
  var val = row[col];
  return (val === null || val === undefined) ? '' : String(val).trim();
}

function readStat_(row, map, headerName) {
  var col = map[headerName];
  if (col === undefined) return '';
  var val = row[col];
  if (val instanceof Date) return '';
  return (val === null || val === undefined) ? '' : String(val).trim();
}

// ── Internal: Build a write-row aligned to live header order ─
// Places each field value into the column whose header text matches.
// Columns not in our field map are written as empty string.
function buildWriteRow_(sheet, entry) {
  var map     = buildHeaderMap_(sheet);
  var lastCol = sheet.getLastColumn();
  if (lastCol < 1) throw new Error('Sheet "' + sheet.getName() + '" appears to have no headers in row 1.');

  // All known fields we might write
  var fieldMap = {};
  fieldMap[H.academicYear] = String(entry.academicYear || '');
  fieldMap[H.session]      = String(entry.session      || '');
  fieldMap[H.day]          = String(entry.day          || '');
  fieldMap[H.programme]    = String(entry.programme    || '');
  fieldMap[H.semester]     = String(entry.semester     || '');
  fieldMap[H.faculty]      = String(entry.faculty      || '');
  fieldMap[H.classCode]    = String(entry.classCode    || '');
  fieldMap[H.subject]      = String(entry.subject      || '');
  fieldMap[H.level]        = String(entry.level        || '');
  fieldMap[H.section]      = String(entry.section      || '');
  fieldMap[H.lecturerName] = String(entry.lecturerName || '');
  fieldMap[H.lecturerAbbr] = String(entry.lecturerAbbr || '');
  fieldMap[H.modeOfStudy]  = (entry.modeOfStudy == null) ? '' : String(entry.modeOfStudy);
  fieldMap[H.room]         = String(entry.room         || '');

  var writeRow = new Array(lastCol).fill('');
  Object.keys(fieldMap).forEach(function(headerName) {
    var col = map[headerName];
    if (col !== undefined && col < lastCol) {
      writeRow[col] = fieldMap[headerName];
    }
  });
  return writeRow;
}

// ── Internal: Cache helpers ───────────────────────────────────
function cacheGet_(key) {
  try {
    var v = CacheService.getScriptCache().get(key);
    return v ? JSON.parse(v) : null;
  } catch(e) { return null; }
}
function cachePut_(key, data, ttl) {
  try {
    var s = JSON.stringify(data);
    // CacheService has a 100KB per-entry limit; skip silently if too large
    if (s.length < 100000) CacheService.getScriptCache().put(key, s, ttl);
  } catch(e) {}
}
function invalidateCache_() {
  try {
    var c = CacheService.getScriptCache();
    c.remove(CACHE_TIMETABLE);
    c.remove(CACHE_DROPDOWNS);
  } catch(e) {}
}

// ════════════════════════════════════════════════════════════
//  SECURITY: RBAC (Role-Based Access Control)
// ════════════════════════════════════════════════════════════
function getUserDetails() {
  try {
    var email = Session.getActiveUser().getEmail();
    if (!email) return { role: 'Viewer', name: 'Debug: Email Blank', abbr: '' };
    
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('Permissions');
    if (!sheet) return { role: 'Viewer', name: 'Debug: Sheet Missing', abbr: '' };
    
    var data = sheet.getDataRange().getValues();
    for (var i = 1; i < data.length; i++) {
      var rowEmail = String(data[i][0]).trim().toLowerCase();
      var rowRole = String(data[i][1]).trim();
      var rowName = String(data[i][2]).trim();
      var rowAbbr = String(data[i][3] || '').trim();
      if (rowEmail === email.toLowerCase()) {
        return { 
          role: rowRole || 'Viewer', 
          name: rowName || email.split('@')[0],
          abbr: rowAbbr
        };
      }
    }
    return { role: 'Viewer', name: 'Debug: Not in Sheet (' + email + ')', abbr: '' };
  } catch (e) {
    return { role: 'Viewer', name: 'Debug: ' + e.message, abbr: '' };
  }
}

function getUserRole() {
  return getUserDetails().role;
}

// ════════════════════════════════════════════════════════════
//  READ: Full schedule array
// ════════════════════════════════════════════════════════════
function getTimetableData() {
  var cached = cacheGet_(CACHE_TIMETABLE);
  if (cached) return cached;

  var sheet  = getSheet_(SHEET_NAME);
  var lastRow = sheet.getLastRow();
  var lastCol = sheet.getLastColumn();

  if (lastRow < 2 || lastCol < 1) return [];

  var values = sheet.getRange(1, 1, lastRow, lastCol).getValues();
  var map    = buildHeaderMap_(sheet);

  // CRITICAL per spec: Academic Year column is the gating field —
  // rows without it are skipped entirely.
  var ayPresent = (map[H.academicYear] !== undefined);

  var rows = [];
  for (var r = 1; r < values.length; r++) {
    var row = values[r];

    // Skip rows where Academic Year is blank
    if (ayPresent) {
      var ayVal = row[map[H.academicYear]];
      if (!ayVal || String(ayVal).trim() === '') continue;
    }

    rows.push({
      _rowNumber   : r + 1,           // 1-based sheet row number
      academicYear : readField_(row, map, H.academicYear),
      session      : readField_(row, map, H.session),
      day          : readField_(row, map, H.day),
      programme    : readField_(row, map, H.programme),
      semester     : readField_(row, map, H.semester),
      faculty      : readField_(row, map, H.faculty),
      classCode    : readField_(row, map, H.classCode),
      subject      : readField_(row, map, H.subject),
      level        : readField_(row, map, H.level),
      section      : readField_(row, map, H.section),
      lecturerName : readField_(row, map, H.lecturerName),
      lecturerAbbr : readField_(row, map, H.lecturerAbbr),
      modeOfStudy  : readField_(row, map, H.modeOfStudy),
      room         : readField_(row, map, H.room)
    });
  }

  cachePut_(CACHE_TIMETABLE, rows, TTL_TIMETABLE);
  return rows;
}

// ════════════════════════════════════════════════════════════
//  READ: Timeline
// ════════════════════════════════════════════════════════════
function getTimelineData() {
  var cached = cacheGet_(CACHE_TIMELINE);
  if (cached) return cached;

  var sheet;
  try {
    sheet = getSheet_(SHEET_TIMELINE);
  } catch (e) {
    return []; // Timeline sheet doesn't exist yet
  }
  
  var lastRow = sheet.getLastRow();
  var lastCol = sheet.getLastColumn();

  if (lastRow < 2 || lastCol < 1) return [];

  var values = sheet.getRange(1, 1, lastRow, lastCol).getValues();
  var map    = buildHeaderMap_(sheet);
  
  var ayPresent = (map[TH.academicYear] !== undefined);

  var rows = [];
  for (var r = 1; r < values.length; r++) {
    var row = values[r];
    if (ayPresent) {
      var ayVal = row[map[TH.academicYear]];
      if (!ayVal || String(ayVal).trim() === '') continue;
    }

    rows.push({
      _rowNumber   : r + 1,
      academicYear : readField_(row, map, TH.academicYear),
      programme    : readField_(row, map, TH.programme),
      semester     : readField_(row, map, TH.semester),
      faculty      : readField_(row, map, TH.faculty),
      dateFrom     : readField_(row, map, TH.dateFrom),
      dateTo       : readField_(row, map, TH.dateTo),
      title        : readField_(row, map, TH.title),
      description  : readField_(row, map, TH.description),
      targetAudience : readField_(row, map, TH.targetAudience)
    });
  }
  // Append External Google Calendar Events
  try {
    var now = new Date();
    var startTime = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());
    var endTime = new Date(now.getFullYear() + 2, now.getMonth(), now.getDate());
    
    for (var i = 0; i < EXTERNAL_CALENDAR_IDS.length; i++) {
      var cal = CalendarApp.getCalendarById(EXTERNAL_CALENDAR_IDS[i]);
      if (cal) {
        var events = cal.getEvents(startTime, endTime);
        for (var e = 0; e < events.length; e++) {
          var ev = events[e];
          var evStart = ev.getStartTime();
          var evEnd = ev.getEndTime();
          if (ev.isAllDayEvent()) {
             // Subtract 1 minute from end time so it doesn't spill over to the next day visually
             evEnd = new Date(evEnd.getTime() - 60000); 
          }
          rows.push({
            _rowNumber: 'gcal_' + i + '_' + e,
            academicYear: '',
            programme: 'External',
            semester: '',
            faculty: '',
            dateFrom: evStart.toISOString(),
            dateTo: evEnd.toISOString(),
            title: ev.getTitle(),
            description: ev.getDescription() || '',
            targetAudience: 'All',
            isGcal: true
          });
        }
      }
    }
  } catch (err) {
    Logger.log('Failed to fetch Google Calendar: ' + err.message + ' | Stack: ' + err.stack);
  }

  cachePut_(CACHE_TIMELINE, rows, TTL_TIMETABLE);
  return rows;
}

// ── Debug: Test Google Calendar Access ──────────────────────
// Run this function manually from the Apps Script editor to check if
// CalendarApp can reach your external calendars. Check the Logs after.
function testGcalAccess() {
  Logger.log('Testing Google Calendar access...');
  for (var i = 0; i < EXTERNAL_CALENDAR_IDS.length; i++) {
    var id = EXTERNAL_CALENDAR_IDS[i];
    try {
      var cal = CalendarApp.getCalendarById(id);
      if (cal) {
        var now = new Date();
        var start = new Date(now.getFullYear() - 1, 0, 1);
        var end = new Date(now.getFullYear() + 2, 11, 31);
        var events = cal.getEvents(start, end);
        Logger.log('SUCCESS: Calendar "' + cal.getName() + '" found. Events in range: ' + events.length);
        if (events.length > 0) {
          Logger.log('  First event: "' + events[0].getTitle() + '" on ' + events[0].getStartTime());
        }
      } else {
        Logger.log('FAIL: CalendarApp.getCalendarById returned null for ID: ' + id);
        Logger.log('  This usually means the calendar is not shared with the script owner or the ID is wrong.');
      }
    } catch (err) {
      Logger.log('ERROR for ID ' + id + ': ' + err.message);
    }
  }
}

function getAcademicTimelineData() {
  var cached = cacheGet_(CACHE_ACADEMIC_TIMELINE);
  if (cached) return cached;

  var sheet;
  try {
    sheet = getSheet_(SHEET_ACADEMIC_TIMELINE);
  } catch (e) {
    return []; // Sheet doesn't exist yet
  }
  
  var lastRow = sheet.getLastRow();
  var lastCol = sheet.getLastColumn();

  if (lastRow < 2 || lastCol < 1) return [];

  var values = sheet.getRange(1, 1, lastRow, lastCol).getValues();
  var map    = buildHeaderMap_(sheet);
  
  var rows = [];
  for (var r = 1; r < values.length; r++) {
    var row = values[r];
    var ayVal = row[map[ATH.academicYear]];
    if (!ayVal || String(ayVal).trim() === '') continue;

    var sDate = readField_(row, map, ATH.startDate);
    if (sDate && Object.prototype.toString.call(sDate) === '[object Date]') {
       sDate = sDate.toISOString(); 
    } else if (sDate) {
       sDate = String(sDate);
    }

    rows.push({
      _rowNumber       : r + 1,
      academicYear     : readField_(row, map, ATH.academicYear),
      programme        : readField_(row, map, ATH.programme),
      semester         : readField_(row, map, ATH.semester),
      faculty          : readField_(row, map, ATH.faculty),
      intake           : readField_(row, map, ATH.intake),
      startDate        : sDate,
      teachingWeeks    : readField_(row, map, ATH.teachingWeeks),
      timelineSequence : readField_(row, map, ATH.timelineSequence)
    });
  }

  cachePut_(CACHE_ACADEMIC_TIMELINE, rows, TTL_TIMETABLE);
  return rows;
}

// ════════════════════════════════════════════════════════════
//  READ: Dropdown option arrays for the frontend
// ════════════════════════════════════════════════════════════
function getDropdownOptions() {
  var options;
  var cached = cacheGet_(CACHE_DROPDOWNS);
  if (cached) {
    options = cached;
  } else {

  // ── 1. Academic Years — sourced ONLY from Timetable_V3 ──
  // Per the architecture spec: Column "Academic Year" in the Timetable
  // sheet is the single source of truth for this filter. Never use a
  // static list or the Data sheet for this field.
  var ttSheet  = getSheet_(SHEET_NAME);
  var ttLastRow = ttSheet.getLastRow();
  var ttLastCol = ttSheet.getLastColumn();
  var ttMap    = (ttLastCol > 0) ? buildHeaderMap_(ttSheet) : {};
  var ayCol    = ttMap[H.academicYear];

  var yearsSet = {};
  if (ayCol !== undefined && ttLastRow >= 2) {
    var ayVals = ttSheet.getRange(2, ayCol + 1, ttLastRow - 1, 1).getValues();
    ayVals.forEach(function(r) {
      var v = String(r[0] || '').trim();
      if (v) yearsSet[v] = true;
    });
  }

  // ── 2. All other options — sourced from Data sheet ───────
  var dataSheet  = null;
  var dvValues   = [];
  var dataMap    = {};
  var dataHeaders = [];

  try {
    dataSheet = getSheet_(DATA_SHEET_NAME);
    var dvLastRow = dataSheet.getLastRow();
    var dvLastCol = dataSheet.getLastColumn();
    if (dvLastRow >= 1 && dvLastCol >= 1) {
      dvValues   = dataSheet.getRange(1, 1, dvLastRow, dvLastCol).getValues();
      dataMap    = buildHeaderMap_(dataSheet);
      dataHeaders = dvValues[0]
        .map(function(h) { return String(h || '').trim(); })
        .filter(function(h) { return h !== ''; });
    }
  } catch(e) {
    // Data sheet missing — degrade gracefully, derive from Timetable rows
    Logger.log('Warning: Data sheet not found — deriving dropdowns from Timetable rows. Error: ' + e.message);
  }

  var lecturerMap = {}, programmes = {}, semesters = {}, faculties = {};
  var subjects = {}, classes = {}, levels = {}, sections = {}, rooms = {};

  if (dvValues.length > 1) {
    for (var r = 1; r < dvValues.length; r++) {
      var row = dvValues[r];
      var abbr  = readField_(row, dataMap, H.lecturerAbbr);
      var lname = readField_(row, dataMap, H.lecturerName);
      var prog  = readField_(row, dataMap, H.programme);
      var sem   = readField_(row, dataMap, H.semester);
      var fac   = readField_(row, dataMap, H.faculty);
      var subj  = readField_(row, dataMap, H.subject);
      var cls   = readField_(row, dataMap, H.classCode);
      var lvl   = readField_(row, dataMap, H.level);
      var sec   = readField_(row, dataMap, H.section);
      var rm    = readField_(row, dataMap, H.room);

      if (abbr)  lecturerMap[abbr] = lname;
      if (prog)  programmes[prog]  = true;
      if (sem)   semesters[sem]    = true;
      if (fac)   faculties[fac]    = true;
      if (subj)  subjects[subj]    = true;
      if (cls)   classes[cls]      = true;
      if (lvl)   levels[lvl]       = true;
      if (sec)   sections[sec]     = true;
      if (rm)    rooms[rm]         = true;
    }
  }

  // ── 3. Fallback: if Data sheet is empty/missing, derive from Timetable ─
  if (Object.keys(lecturerMap).length === 0 && Object.keys(programmes).length === 0) {
    var ttData = getTimetableData();
    ttData.forEach(function(r) {
      if (r.lecturerAbbr)  lecturerMap[r.lecturerAbbr] = r.lecturerName || '';
      if (r.programme)     programmes[r.programme]      = true;
      if (r.semester)      semesters[r.semester]        = true;
      if (r.faculty)       faculties[r.faculty]         = true;
      if (r.subject)       subjects[r.subject]          = true;
      if (r.classCode)     classes[r.classCode]         = true;
      if (r.level)         levels[r.level]              = true;
      if (r.section)       sections[r.section]          = true;
    });
  }

  var options = {
    academicYears : Object.keys(yearsSet).sort().reverse(), // newest first
    lecturers     : Object.keys(lecturerMap).sort().map(function(a) {
                      return { abbr: a, name: lecturerMap[a] };
                    }),
    programmes    : Object.keys(programmes).sort(),
    semesters     : Object.keys(semesters).sort(),
    faculties     : Object.keys(faculties).sort(),
    subjects      : Object.keys(subjects).sort(),
    classes       : Object.keys(classes).sort(),
    levels        : Object.keys(levels).sort(),
    sections      : Object.keys(sections).sort(),
    rooms         : Object.keys(rooms).sort(),
    dataHeaders   : dataHeaders
  };

    cachePut_(CACHE_DROPDOWNS, options, TTL_DROPDOWNS);
  } // End of caching block

  // Attach user-specific identity details AFTER caching
  // NEVER CACHE THESE GLOBALLY, otherwise users inherit the first visitor's role!
  var ud = getUserDetails();
  options.userRole = ud.role;
  options.userName = ud.name;
  options.userAbbr = ud.abbr;

  return options;
}

// ════════════════════════════════════════════════════════════
//  WRITE: Add new session row to Timetable
// ════════════════════════════════════════════════════════════
function addTimetableEntry(entry) {
  try {
    if (getUserRole() !== 'Admin') return { success: false, error: 'Unauthorized: Admins only.' };
    if (!entry || typeof entry !== 'object') {
      return { success: false, error: 'No session data received.' };
    }
    var sheet   = getSheet_(SHEET_NAME);
    var rowData = buildWriteRow_(sheet, entry);
    sheet.appendRow(rowData);
    SpreadsheetApp.flush();
    invalidateCache_();
    return { success: true };
  } catch(e) {
    Logger.log('addTimetableEntry error: ' + e.message);
    return { success: false, error: e.message };
  }
}

// ════════════════════════════════════════════════════════════
//  WRITE: Update existing session row (by _rowNumber)
// ════════════════════════════════════════════════════════════
function updateTimetableEntry(entry) {
  try {
    if (getUserRole() !== 'Admin') return { success: false, error: 'Unauthorized: Admins only.' };
    if (!entry || typeof entry !== 'object') {
      return { success: false, error: 'No session data received.' };
    }
    var rn = parseInt(entry._rowNumber, 10);
    if (!rn || rn < 2) {
      return { success: false, error: 'Missing or invalid row reference (_rowNumber = ' + entry._rowNumber + ').' };
    }

    var sheet   = getSheet_(SHEET_NAME);
    var lastRow = sheet.getLastRow();
    if (rn > lastRow) {
      return { success: false, error: 'Row ' + rn + ' does not exist (sheet has ' + lastRow + ' rows). The record may have been deleted.' };
    }

    var map = buildHeaderMap_(sheet);

    // Write each known field into its correct column by header name
    var fieldMap = {};
    fieldMap[H.academicYear] = String(entry.academicYear || '');
    fieldMap[H.session]      = String(entry.session      || '');
    fieldMap[H.day]          = String(entry.day          || '');
    fieldMap[H.programme]    = String(entry.programme    || '');
    fieldMap[H.semester]     = String(entry.semester     || '');
    fieldMap[H.faculty]      = String(entry.faculty      || '');
    fieldMap[H.classCode]    = String(entry.classCode    || '');
    fieldMap[H.subject]      = String(entry.subject      || '');
    fieldMap[H.level]        = String(entry.level        || '');
    fieldMap[H.section]      = String(entry.section      || '');
    fieldMap[H.lecturerName] = String(entry.lecturerName || '');
    fieldMap[H.lecturerAbbr] = String(entry.lecturerAbbr || '');
    fieldMap[H.modeOfStudy]  = (entry.modeOfStudy == null) ? '' : String(entry.modeOfStudy);
    fieldMap[H.room]         = String(entry.room         || '');

    Object.keys(fieldMap).forEach(function(headerName) {
      var col = map[headerName]; // 0-based
      if (col !== undefined) {
        sheet.getRange(rn, col + 1).setValue(fieldMap[headerName]);
      }
    });

    SpreadsheetApp.flush();
    invalidateCache_();
    return { success: true };
  } catch(e) {
    Logger.log('updateTimetableEntry error: ' + e.message);
    return { success: false, error: e.message };
  }
}

// ════════════════════════════════════════════════════════════
//  WRITE: Copy session (insert a new row, strip _rowNumber)
// ════════════════════════════════════════════════════════════
function copyTimetableEntry(entry) {
  try {
    if (getUserRole() !== 'Admin') return { success: false, error: 'Unauthorized: Admins only.' };
    if (!entry || typeof entry !== 'object') {
      return { success: false, error: 'No session data provided to copy.' };
    }
    // Strip the source row reference — the copy becomes a brand new append
    var copy = JSON.parse(JSON.stringify(entry));
    delete copy._rowNumber;

    if (!copy.academicYear || !copy.day || !copy.session) {
      return { success: false, error: 'Source session is missing required fields (Academic Year, Day, or Session).' };
    }
    return addTimetableEntry(copy);
  } catch(e) {
    Logger.log('copyTimetableEntry error: ' + e.message);
    return { success: false, error: e.message };
  }
}

// ════════════════════════════════════════════════════════════
//  WRITE: Delete session row (by 1-based row number)
// ════════════════════════════════════════════════════════════
function deleteTimetableEntry(rowNumber) {
  try {
    if (getUserRole() !== 'Admin') return { success: false, error: 'Unauthorized: Admins only.' };
    var rn = parseInt(rowNumber, 10);
    if (!rn || rn < 2) {
      return { success: false, error: 'Invalid row number: ' + rowNumber + '. Row 1 is the header and cannot be deleted.' };
    }
    var sheet   = getSheet_(SHEET_NAME);
    var lastRow = sheet.getLastRow();
    if (rn > lastRow) {
      return { success: false, error: 'Row ' + rn + ' does not exist (sheet has ' + lastRow + ' rows).' };
    }
    sheet.deleteRow(rn);
    SpreadsheetApp.flush();
    invalidateCache_();
    return { success: true };
  } catch(e) {
    Logger.log('deleteTimetableEntry error: ' + e.message);
    return { success: false, error: e.message };
  }
}

// ════════════════════════════════════════════════════════════
//  WRITE: Add a new value to a column in the Data sheet
//  (used by the "Create" modal in the frontend)
// ════════════════════════════════════════════════════════════
function addDataEntry(columnName, value) {
  try {
    if (getUserRole() !== 'Admin') return { success: false, error: 'Unauthorized: Admins only.' };
    if (!columnName || !value) {
      return { success: false, error: 'Column name and value are both required.' };
    }
    var sheet   = getSheet_(DATA_SHEET_NAME);
    var map     = buildHeaderMap_(sheet);
    var colIdx  = map[String(columnName).trim()]; // 0-based

    if (colIdx === undefined) {
      return { success: false, error: 'Column "' + columnName + '" not found in Data sheet. Available headers: ' + Object.keys(map).join(', ') };
    }

    // Build a sparse row — only the target column gets the value
    var lastCol = sheet.getLastColumn();
    var rowData = new Array(lastCol).fill('');
    rowData[colIdx] = String(value).trim();
    sheet.appendRow(rowData);
    invalidateCache_();
    return { success: true };
  } catch(e) {
    Logger.log('addDataEntry error: ' + e.message);
    return { success: false, error: e.message };
  }
}

function diagnoseSheetsAndHeaders() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var allSheets = ss.getSheets().map(function(s) { return s.getName(); });
  Logger.log('All sheets in this spreadsheet: ' + allSheets.join(', '));

  [SHEET_NAME, DATA_SHEET_NAME].forEach(function(name) {
    var sheet = ss.getSheetByName(name);
    if (!sheet) {
      Logger.log('MISSING SHEET: "' + name + '"');
      return;
    }
    var lastCol = sheet.getLastColumn();
    var lastRow = sheet.getLastRow();
    var headers = lastCol > 0 ? sheet.getRange(1, 1, 1, lastCol).getValues()[0] : [];
    Logger.log('Sheet "' + name + '": ' + lastRow + ' rows, ' + lastCol + ' cols');
    Logger.log('  Headers: ' + headers.map(function(h, i) {
      return '[' + i + '] "' + h + '"';
    }).join(', '));
  });
}

// ════════════════════════════════════════════════════════════
//  TIMELINE CRUD
// ════════════════════════════════════════════════════════════

function buildWriteRowTimeline_(sheet, entry) {
  var lastCol = sheet.getLastColumn();
  if (lastCol < 1) throw new Error('Timeline sheet is empty (no headers found).');
  var map = buildHeaderMap_(sheet);
  var rowData = new Array(lastCol).fill('');
  
  if (map[TH.academicYear] !== undefined) rowData[map[TH.academicYear]] = String(entry.academicYear || '').trim();
  if (map[TH.programme] !== undefined)    rowData[map[TH.programme]] = String(entry.programme || '').trim();
  if (map[TH.semester] !== undefined)     rowData[map[TH.semester]] = String(entry.semester || '').trim();
  if (map[TH.faculty] !== undefined)      rowData[map[TH.faculty]] = String(entry.faculty || '').trim();
  if (map[TH.dateFrom] !== undefined)     rowData[map[TH.dateFrom]] = String(entry.dateFrom || '').trim();
  if (map[TH.dateTo] !== undefined)       rowData[map[TH.dateTo]] = String(entry.dateTo || '').trim();
  if (map[TH.title] !== undefined)        rowData[map[TH.title]] = String(entry.title || '').trim();
  if (map[TH.description] !== undefined)  rowData[map[TH.description]] = String(entry.description || '').trim();
  if (map[TH.targetAudience] !== undefined) rowData[map[TH.targetAudience]] = String(entry.targetAudience || '').trim();
  
  return rowData;
}

function addTimelineEvent(entry) {
  try {
    if (getUserRole() !== 'Admin') return { success: false, error: 'Unauthorized: Admins only.' };
    var sheet = getSheet_(SHEET_TIMELINE);
    var rowData = buildWriteRowTimeline_(sheet, entry);
    sheet.appendRow(rowData);
    SpreadsheetApp.flush();
    cachePut_(CACHE_TIMELINE, null, 1); // invalidate timeline cache
    return { success: true };
  } catch(e) {
    return { success: false, error: e.message };
  }
}

function updateTimelineEvent(entry) {
  try {
    if (getUserRole() !== 'Admin') return { success: false, error: 'Unauthorized: Admins only.' };
    var rn = parseInt(entry._rowNumber, 10);
    if (!rn || rn < 2) return { success: false, error: 'Invalid row number.' };
    
    var sheet = getSheet_(SHEET_TIMELINE);
    var lastRow = sheet.getLastRow();
    if (rn > lastRow) return { success: false, error: 'Row does not exist.' };
    
    var rowData = buildWriteRowTimeline_(sheet, entry);
    var range = sheet.getRange(rn, 1, 1, rowData.length);
    range.setValues([rowData]);
    SpreadsheetApp.flush();
    cachePut_(CACHE_TIMELINE, null, 1); // invalidate timeline cache
    return { success: true };
  } catch(e) {
    return { success: false, error: e.message };
  }
}

function deleteTimelineEvent(rowNumber) {
  try {
    if (getUserRole() !== 'Admin') return { success: false, error: 'Unauthorized: Admins only.' };
    var rn = parseInt(rowNumber, 10);
    if (!rn || rn < 2) return { success: false, error: 'Invalid row number.' };
    
    var sheet = getSheet_(SHEET_TIMELINE);
    var lastRow = sheet.getLastRow();
    if (rn > lastRow) return { success: false, error: 'Row does not exist.' };
    
    sheet.deleteRow(rn);
    SpreadsheetApp.flush();
    cachePut_(CACHE_TIMELINE, null, 1); // invalidate timeline cache
    return { success: true };
  } catch(e) {
    return { success: false, error: e.message };
  }
}

// ════════════════════════════════════════════════════════════
//  DIAGNOSTICS: Run this manually in the Apps Script editor
//  to verify the sheet is reachable and headers are correct.
// ════════════════════════════════════════════════════════════
function diagnoseSheetsAndHeaders() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var allSheets = ss.getSheets().map(function(s) { return s.getName(); });
  Logger.log('All sheets in this spreadsheet: ' + allSheets.join(', '));

  [SHEET_NAME, DATA_SHEET_NAME, SHEET_TIMELINE].forEach(function(name) {
    var sheet = ss.getSheetByName(name);
    if (!sheet) {
      Logger.log('MISSING SHEET: "' + name + '"');
      return;
    }
    var lastCol = sheet.getLastColumn();
    var lastRow = sheet.getLastRow();
    var headers = lastCol > 0 ? sheet.getRange(1, 1, 1, lastCol).getValues()[0] : [];
    Logger.log('Sheet "' + name + '": ' + lastRow + ' rows, ' + lastCol + ' cols');
    Logger.log('  Headers: ' + headers.map(function(h, i) {
      return '[' + i + '] "' + h + '"';
    }).join(', '));

    // Check which expected headers are missing
    var map = buildHeaderMap_(sheet);
    var missing = [];
    var expected = (name === SHEET_TIMELINE) ? TH : H;
    Object.keys(expected).forEach(function(key) {
      if (map[expected[key]] === undefined) missing.push(expected[key]);
    });
    if (missing.length) Logger.log('  MISSING HEADERS: ' + missing.join(', '));
    else Logger.log('  All expected headers found.');
  });
}

// ════════════════════════════════════════════════════════════
//  DEADLINE TRACKER
// ════════════════════════════════════════════════════════════

var SHEET_DEADLINE = 'Deadline_Tracker';
var CACHE_DEADLINE = 'live_deadline_v1';

// Canonical header names for the Deadline_Tracker sheet
var DTH = {
  academicYear     : 'Academic Year',
  programme        : 'Programme',
  semester         : 'Semester',
  faculty          : 'Faculty',
  subject          : 'Subject',
  assessmentMethod : 'Assessment Method',
  examDate         : 'Exam Date',
  csDate           : 'Content Submission Date',
  csStat           : 'Content Submission Status',
  cvrDate          : 'Content Validation Report Date',
  cvrStat          : 'Content Validation Status',
  upopDate         : 'Content on UPOP Date',
  upopStat         : 'Content on UPOP Status',
  gopDate          : 'Grading on UPOP Date',
  gopStat          : 'Grading on UPOP Status',
  grDate           : 'Grading Report Date',
  grStat           : 'Grading Report Status',
  guDate           : 'Grading on UPERP Date',
  guStat           : 'Grading on UPERP Status'
};

// Status columns Lecturers & Viewers are allowed to update/view
var DEADLINE_ALLOWED_RESTRICTED = [
  'Content Submission Status',
  'Content on UPOP Status',
  'Grading on UPOP Status'
];

// Valid status values for dropdown
var DEADLINE_STATUSES = ['Pending', 'Submitted', 'Late Submission', 'Overdue', 'Not Required', 'Done'];

// ── onEdit trigger: auto-calculate deadline dates from Exam Date ──────────
// Install this as a simple trigger — it fires whenever any cell in the
// spreadsheet is edited. It checks if the edit is in Deadline_Tracker
// column "Exam Date" and, if so, populates all derived date columns.
function onEdit(e) {
  if (!e) return; // Prevent errors if run manually from the editor
  try {
    var sheet = e.range.getSheet();
    if (sheet.getName() !== SHEET_DEADLINE) return;

    var map = buildHeaderMap_(sheet);
    var examDateCol = map[DTH.examDate]; // 0-based
    if (examDateCol === undefined) return;

    var editedCol = e.range.getColumn() - 1; // convert to 0-based
    if (editedCol !== examDateCol) return;

    var editedRow = e.range.getRow();
    if (editedRow < 2) return; // skip header row

    var examVal = e.range.getValue();

    // If exam date cleared, clear all derived date columns too
    if (!examVal || String(examVal).trim() === '') {
      [DTH.csDate, DTH.cvrDate, DTH.upopDate, DTH.gopDate, DTH.grDate, DTH.guDate]
        .forEach(function(col) {
          var c = map[col];
          if (c !== undefined) sheet.getRange(editedRow, c + 1).clearContent();
        });
      return;
    }

    // Parse exam date
    var exam = (examVal instanceof Date) ? examVal : new Date(examVal);
    if (isNaN(exam.getTime())) return;

    // ── Calculate all dates from the exam date anchor ──────────────
    // Content on UPOP Date:            Exam − 14 days
    var upopDate = new Date(exam);
    upopDate.setDate(exam.getDate() - 14);

    // Content Submission Date:          Exam − 28 days
    var csDate = new Date(exam);
    csDate.setDate(exam.getDate() - 28);

    // Content Validation Report Date:   Content on UPOP − 7 days (= Exam − 21 days)
    var cvrDate = new Date(upopDate);
    cvrDate.setDate(upopDate.getDate() - 7);

    // Grading on UPOP Date:             Exam + 10 days
    var gopDate = new Date(exam);
    gopDate.setDate(exam.getDate() + 10);

    // Grading on UPERP Date:            Exam + 14 days
    var guDate = new Date(exam);
    guDate.setDate(exam.getDate() + 14);

    // Grading Report Date:              Grading on UPERP − 3 days (= Exam + 11 days)
    var grDate = new Date(guDate);
    grDate.setDate(guDate.getDate() - 3);

    // ── Write all calculated dates ────────────────────────────────
    var writes = [
      { header: DTH.csDate,   value: csDate   },
      { header: DTH.cvrDate,  value: cvrDate  },
      { header: DTH.upopDate, value: upopDate },
      { header: DTH.gopDate,  value: gopDate  },
      { header: DTH.grDate,   value: grDate   },
      { header: DTH.guDate,   value: guDate   }
    ];

    writes.forEach(function(w) {
      var col = map[w.header];
      if (col !== undefined) {
        sheet.getRange(editedRow, col + 1).setValue(w.value);
      }
    });

    SpreadsheetApp.flush();

    // Invalidate deadline cache so the web app picks up fresh data
    try { CacheService.getScriptCache().remove(CACHE_DEADLINE); } catch(ex) {}

  } catch(err) {
    Logger.log('onEdit Deadline Tracker error: ' + err.message);
  }
}

// ── getDeadlineData(filters): fetch rows with RBAC column stripping ───────
function getDeadlineData(filters) {
  try {
    var ud   = getUserDetails();
    var role = ud.role;
    var isRestricted = (role !== 'Admin');

    var sheet;
    try {
      sheet = getSheet_(SHEET_DEADLINE);
    } catch(e) {
      return { rows: [], role: role, columns: [], error: e.message };
    }

    var lastRow = sheet.getLastRow();
    var lastCol = sheet.getLastColumn();
    if (lastRow < 2 || lastCol < 1) {
      return { rows: [], role: role, columns: [] };
    }

    var values = sheet.getRange(1, 1, lastRow, lastCol).getValues();
    var map    = buildHeaderMap_(sheet);
    var tz     = Session.getScriptTimeZone();

    // Helper: format a date cell value as "dd MMM yyyy", or return '' 
    function fmtDate(val) {
      if (val instanceof Date && !isNaN(val.getTime())) {
        return Utilities.formatDate(val, tz, 'dd MMM yyyy');
      }
      return val ? String(val).trim() : '';
    }

    var rows = [];
    for (var r = 1; r < values.length; r++) {
      var row = values[r];
      var ay  = readField_(row, map, DTH.academicYear);

      var examRaw = map[DTH.examDate] !== undefined ? row[map[DTH.examDate]] : '';

      rows.push({
        _rowNumber       : r + 1,
        academicYear     : ay,
        programme        : readField_(row, map, DTH.programme),
        semester         : readField_(row, map, DTH.semester),
        faculty          : readField_(row, map, DTH.faculty),
        subject          : readField_(row, map, DTH.subject),
        assessmentMethod : readField_(row, map, DTH.assessmentMethod),
        examDate         : fmtDate(examRaw),
        csDate           : fmtDate(map[DTH.csDate]   !== undefined ? row[map[DTH.csDate]]   : ''),
        csStat           : readStat_(row, map, DTH.csStat),
        cvrDate          : fmtDate(map[DTH.cvrDate]  !== undefined ? row[map[DTH.cvrDate]]  : ''),
        cvrStat          : readStat_(row, map, DTH.cvrStat),
        upopDate         : fmtDate(map[DTH.upopDate] !== undefined ? row[map[DTH.upopDate]] : ''),
        upopStat         : readStat_(row, map, DTH.upopStat),
        gopDate          : fmtDate(map[DTH.gopDate]  !== undefined ? row[map[DTH.gopDate]]  : ''),
        gopStat          : readStat_(row, map, DTH.gopStat),
        grDate           : fmtDate(map[DTH.grDate]   !== undefined ? row[map[DTH.grDate]]   : ''),
        grStat           : readStat_(row, map, DTH.grStat),
        guDate           : fmtDate(map[DTH.guDate]   !== undefined ? row[map[DTH.guDate]]   : ''),
        guStat           : readStat_(row, map, DTH.guStat)
      });
    }

    // Apply frontend filters
    if (filters) {
      if (filters.year && filters.year.length) rows = rows.filter(function(r){ return filters.year.indexOf(r.academicYear) !== -1; });
      if (filters.prog && filters.prog.length) rows = rows.filter(function(r){ return filters.prog.indexOf(r.programme)    !== -1; });
      if (filters.sem  && filters.sem.length)  rows = rows.filter(function(r){ return filters.sem.indexOf(r.semester)      !== -1; });
      if (filters.fac  && filters.fac.length)  rows = rows.filter(function(r){ return filters.fac.indexOf(r.faculty)       !== -1; });
      if (filters.subj && filters.subj.length) rows = rows.filter(function(r){ return filters.subj.indexOf(r.subject)      !== -1; });
    }

    // Strip restricted columns for Lecturer / Viewer
    if (isRestricted) {
      rows = rows.map(function(r) {
        return {
          _rowNumber: r._rowNumber, academicYear: r.academicYear,
          programme: r.programme, semester: r.semester,
          faculty: r.faculty, subject: r.subject,
          assessmentMethod: r.assessmentMethod, examDate: r.examDate,
          csDate: r.csDate, csStat: r.csStat,
          upopDate: r.upopDate, upopStat: r.upopStat,
          gopDate: r.gopDate, gopStat: r.gopStat
        };
      });
    }

    // Column definitions sent to the frontend
    var allCols = [
      { dateKey: 'csDate',   statKey: 'csStat',   label: 'Content Submission',        statCol: DTH.csStat   },
      { dateKey: 'cvrDate',  statKey: 'cvrStat',  label: 'Content Validation Report',  statCol: DTH.cvrStat  },
      { dateKey: 'upopDate', statKey: 'upopStat', label: 'Content on UPOP',            statCol: DTH.upopStat },
      { dateKey: 'gopDate',  statKey: 'gopStat',  label: 'Grading on UPOP',            statCol: DTH.gopStat  },
      { dateKey: 'grDate',   statKey: 'grStat',   label: 'Grading Report',             statCol: DTH.grStat   },
      { dateKey: 'guDate',   statKey: 'guStat',   label: 'Grading on UPERP',           statCol: DTH.guStat   }
    ];
    var restrictedCols = [
      { dateKey: 'csDate',  statKey: 'csStat',  label: 'Content Submission', statCol: DTH.csStat  },
      { dateKey: 'upopDate', statKey: 'upopStat', label: 'Content on UPOP',   statCol: DTH.upopStat },
      { dateKey: 'gopDate', statKey: 'gopStat', label: 'Grading on UPOP',    statCol: DTH.gopStat }
    ];

    return {
      rows    : rows,
      role    : role,
      columns : isRestricted ? restrictedCols : allCols
    };

  } catch(e) {
    Logger.log('getDeadlineData error: ' + e.message);
    return { rows: [], role: 'Viewer', columns: [], error: e.message };
  }
}

// ── updateDeadlineStatus: role-verified status write-back ─────────────────
function updateDeadlineStatus(rowNumber, columnName, newStatus) {
  try {
    var ud   = getUserDetails();
    var role = ud.role;

    // Viewers cannot write anything
    if (role === 'Viewer') {
      return { success: false, error: 'Unauthorized: Read-only access.' };
    }

    // Lecturers can only update their two permitted status columns
    if (role !== 'Admin' && DEADLINE_ALLOWED_RESTRICTED.indexOf(columnName) === -1) {
      return { success: false, error: 'Unauthorized: You may only update Content Submission Status and Grading on UPOP Status.' };
    }

    // Validate the incoming status value
    if (DEADLINE_STATUSES.indexOf(newStatus) === -1) {
      return { success: false, error: 'Invalid status value: "' + newStatus + '".' };
    }

    var rn = parseInt(rowNumber, 10);
    if (!rn || rn < 2) return { success: false, error: 'Invalid row number.' };

    var sheet   = getSheet_(SHEET_DEADLINE);
    var lastRow = sheet.getLastRow();
    if (rn > lastRow) return { success: false, error: 'Row ' + rn + ' does not exist.' };

    var map = buildHeaderMap_(sheet);
    var col = map[columnName];
    if (col === undefined) return { success: false, error: 'Column "' + columnName + '" not found in sheet.' };

    var cell = sheet.getRange(rn, col + 1);
    try {
      cell.setValue(newStatus);
    } catch(err) {
      var dv = cell.getDataValidation();
      var allowedStr = "Unknown";
      if (dv) {
        var criteria = dv.getCriteriaType();
        var vals = dv.getCriteriaValues();
        allowedStr = "Criteria: " + criteria + " | Values: " + JSON.stringify(vals);
      }
      return { success: false, error: 'Sheet Data Validation Error: ' + err.message + ' --- Allowed in Sheet: ' + allowedStr };
    }
    
    SpreadsheetApp.flush();
    try { CacheService.getScriptCache().remove(CACHE_DEADLINE); } catch(ex) {}

    return { success: true };

  } catch(e) {
    Logger.log('updateDeadlineStatus error: ' + e.message);
    return { success: false, error: e.message };
  }
}

// ── TEST FUNCTION: run this directly in Apps Script editor to diagnose ───────
// Select this function from the dropdown at the top and click "Run"
// Then check the "Execution log" at the bottom of the Apps Script editor.
function testDeadlineData() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  Logger.log('=== Spreadsheet name: ' + ss.getName());
  
  var allSheets = ss.getSheets();
  Logger.log('=== All sheet tabs (' + allSheets.length + '):');
  allSheets.forEach(function(s) { Logger.log('  - "' + s.getName() + '"'); });

  var sheet = ss.getSheetByName('Deadline_Tracker');
  if (!sheet) {
    Logger.log('=== ERROR: Sheet "Deadline_Tracker" NOT FOUND!');
    return;
  }
  Logger.log('=== Sheet found: "' + sheet.getName() + '"');
  Logger.log('=== Last row: ' + sheet.getLastRow() + ', Last col: ' + sheet.getLastColumn());
  
  if (sheet.getLastRow() < 2) {
    Logger.log('=== ERROR: Sheet has no data rows (only header or empty)!');
    return;
  }
  
  var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  Logger.log('=== Headers found: ' + JSON.stringify(headers));
  
  var expected = ['Academic Year','Programme','Semester','Faculty','Subject','Assessment Method','Exam Date'];
  expected.forEach(function(h) {
    var found = headers.some(function(header) { return String(header).trim() === h; });
    Logger.log('  Header "' + h + '": ' + (found ? 'OK' : 'MISSING!'));
  });

  var row2 = sheet.getRange(2, 1, 1, sheet.getLastColumn()).getValues()[0];
  Logger.log('=== Row 2 data: ' + JSON.stringify(row2));
}
