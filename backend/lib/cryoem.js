// CryoEM reference: the magnification table with its hole sizes, and session
// outcomes. `pool` is this module's own database; `coreTags` is core's shared
// tags (coreApi.tags, core v0.1.307), missing on an older core.

// [column, label, kind, max]. 'count' is a whole number, others have decimals.
const MAGNIFICATION_NUMBERS = [
  ['pixel_size', 'Pixel size', 'decimal', 9999999],
  ['field_of_view', 'Field of view', 'decimal', 9999999999],
  ['total_dose', 'Total dose', 'decimal', 99999999]
];
const HOLE_NUMBERS = [
  ['hole_size', 'Hole size', 'decimal', 99999999],
  ['shots_center', 'Shots centre', 'count', 2147483647],
  ['movies_per_hour_center', 'Movies per hour centre', 'count', 2147483647],
  ['shots_sides', 'Shots sides', 'count', 2147483647],
  ['movies_per_hour_sides', 'Movies per hour sides', 'count', 2147483647]
];
const SESSION_NUMBERS = [
  ['eer1_pixel_size', 'EER 1', 'decimal', 9999999],
  ['eer2_pixel_size', 'EER 2', 'decimal', 9999999],
  ['total_dose', 'Total dose', 'decimal', 99999999],
  ['movies_kept', 'Movies kept', 'count', 2147483647],
  ['reject_percent', 'Reject (%)', 'decimal', 100],
  ['movies_with_particles', 'Movies with particles', 'count', 2147483647],
  ['particles_total', 'Particles total', 'count', 2147483647],
  ['particles_range_min', 'Particles range minimum', 'count', 2147483647],
  ['particles_range_max', 'Particles range maximum', 'count', 2147483647],
  ['particles_average', 'Particles average', 'decimal', 99999999],
  ['resolution', 'Resolution', 'decimal', 9999999]
];

const blank = v => v === undefined || v === null || String(v).trim() === '';

// Fills `out` from `input`; returns an error message or ''. 0 is a value.
function readNumbers(input, specs, out, where = '') {
  for (const [column, label, kind, max] of specs) {
    if (blank(input[column])) return `${where}${label} is missing.`;
    const n = Number(input[column]);
    if (!Number.isFinite(n) || n < 0 || n > max) return `${where}${label} must be a number from 0 to ${max}.`;
    if (kind === 'count' && !Number.isInteger(n)) return `${where}${label} must be a whole number.`;
    out[column] = n;
  }
  return '';
}

function readText(input, column, label, max, required, out) {
  const text = String(input[column] ?? '').trim();
  if (required && !text) return `${label} is missing.`;
  if (text.length > max) return `${label} is longer than ${max} characters.`;
  out[column] = text;
  return '';
}

function readMagnification(input = {}) {
  const value = {};
  const error = readText(input, 'magnification', 'Magnification', 50, true, value)
    || readNumbers(input, MAGNIFICATION_NUMBERS, value);
  if (error) return { error };
  const tag = Number(input.core_tag_id);
  value.core_tag_id = Number.isInteger(tag) && tag > 0 ? tag : null;
  const rows = Array.isArray(input.holeSizes) ? input.holeSizes : [];
  // A row with nothing typed in it is left out.
  const filled = rows.filter(row => row && HOLE_NUMBERS.some(([column]) => !blank(row[column])));
  if (filled.length > 50) return { error: 'Use at most 50 hole sizes.' };
  value.holeSizes = [];
  for (const [i, row] of filled.entries()) {
    const hole = {};
    const holeError = readNumbers(row, HOLE_NUMBERS, hole, `Hole size row ${i + 1}: `);
    if (holeError) return { error: holeError };
    value.holeSizes.push(hole);
  }
  return { value };
}

function readSession(input = {}) {
  const value = {};
  const date = String(input.session_date || '');
  const parsed = new Date(`${date}T00:00:00Z`);
  // toISOString here only checks that the date exists; nothing shows it.
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    return { error: 'Date is missing or wrong.' };
  }
  value.session_date = date;
  const error = readText(input, 'microscope', 'Microscope', 100, true, value) || readNumbers(input, SESSION_NUMBERS, value);
  if (error) return { error };
  if (value.particles_range_min > value.particles_range_max) return { error: 'The particles range minimum is above the maximum.' };
  return { value };
}

const MAGNIFICATION_COLUMNS = ['magnification', 'core_tag_id', ...MAGNIFICATION_NUMBERS.map(s => s[0])];
const SESSION_COLUMNS = ['session_date', 'microscope', ...SESSION_NUMBERS.map(s => s[0])];

async function listMagnifications(pool, coreTags) {
  const [rows, holes] = await Promise.all([
    pool.query(`SELECT id, version, ${MAGNIFICATION_COLUMNS.join(', ')} FROM help_magnifications ORDER BY id`),
    pool.query(`SELECT id, magnification_id, ${HOLE_NUMBERS.map(s => s[0]).join(', ')} FROM help_hole_sizes ORDER BY hole_size, id`)
  ]);
  const ids = [...new Set(rows.map(r => r.core_tag_id).filter(Boolean))];
  const names = coreTags && ids.length ? await coreTags.get(ids) : [];
  const nameOf = new Map(names.map(t => [t.id, t.name]));
  return rows.map(row => ({ ...row, tag: nameOf.get(row.core_tag_id) || '', holeSizes: holes.filter(h => h.magnification_id === row.id) }));
}

function listSessions(pool) {
  const columns = SESSION_COLUMNS.map(c => (c === 'session_date' ? "DATE_FORMAT(session_date, '%Y-%m-%d') AS session_date" : c));
  return pool.query(`SELECT id, version, ${columns.join(', ')} FROM help_session_outcomes ORDER BY help_session_outcomes.session_date DESC, id DESC`);
}

function insert(db, table, columns, value, extra = {}) {
  const names = [...Object.keys(extra), ...columns];
  return db.query(
    `INSERT INTO ${table} (${names.join(', ')}) VALUES (${names.map(() => '?').join(', ')})`,
    [...Object.values(extra), ...columns.map(c => value[c])]
  );
}

// false when someone else changed or deleted the row since `version` was read.
async function change(db, table, columns, value, id, version) {
  const result = await db.query(
    `UPDATE ${table} SET ${columns.map(c => `${c} = ?`).join(', ')}, version = version + 1 WHERE id = ? AND version = ?`,
    [...columns.map(c => value[c]), id, version]
  );
  return result.affectedRows === 1;
}

// id null creates; returns the id, or null when the version no longer matches.
async function saveMagnification(pool, id, version, value, coreTags) {
  // A tag deleted since the form was opened is simply no tag.
  if (value.core_tag_id !== null && coreTags && (await coreTags.get([value.core_tag_id])).length === 0) value.core_tag_id = null;
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    let rowId = id;
    if (id === null) {
      rowId = (await insert(conn, 'help_magnifications', MAGNIFICATION_COLUMNS, value)).insertId;
    } else if (!await change(conn, 'help_magnifications', MAGNIFICATION_COLUMNS, value, id, version)) {
      await conn.rollback();
      return null;
    } else {
      await conn.query('DELETE FROM help_hole_sizes WHERE magnification_id = ?', [id]);
    }
    for (const hole of value.holeSizes) {
      await insert(conn, 'help_hole_sizes', HOLE_NUMBERS.map(s => s[0]), hole, { magnification_id: rowId });
    }
    await conn.commit();
    return rowId;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

async function saveSession(pool, id, version, value) {
  if (id === null) return (await insert(pool, 'help_session_outcomes', SESSION_COLUMNS, value)).insertId;
  return await change(pool, 'help_session_outcomes', SESSION_COLUMNS, value, id, version) ? id : null;
}

async function remove(pool, table, id) {
  const result = await pool.query(`DELETE FROM ${table} WHERE id = ?`, [id]);
  return result.affectedRows === 1;
}

module.exports = { readMagnification, readSession, listMagnifications, listSessions, saveMagnification, saveSession, remove };
