// Staff-written articles: reading, searching and saving. `pool` is this
// module's own database.
const CATEGORIES = ['procedure', 'policy', 'other'];
const AUDIENCES = ['all', 'staff'];
// Same roles core treats as staff in help (docs/help/README.md).
const STAFF_ROLES = ['developer', 'administrator', 'facility_manager', 'facility_staff'];
const MAX_TITLE = 200;
// Small enough for an unsaved draft to fit in core's page state (64 KB).
const MAX_BODY = 40000; // characters
const MAX_MODULES = 100;
const MODULE_ID = /^[a-z0-9][a-z0-9_.-]{0,63}$/;

const isStaff = user => (user.roles || []).some(role => STAFF_ROLES.includes(role));

const STAFF_MARK = /<!--\s*(\/?)\s*staff\s*-->/i;

// Rewrites the staff markers to the exact form that hides text; null when one
// shares its line with other text, which would then not be hidden.
function tidyStaffMarks(body) {
  const lines = body.split('\n').map(line => {
    const mark = STAFF_MARK.exec(line);
    if (!mark) return line;
    return mark[0] === line.trim() ? `<!-- ${mark[1]}staff -->` : null;
  });
  return lines.includes(null) ? null : lines.join('\n');
}

// Returns { error } or the cleaned article.
function readInput(input = {}) {
  const title = String(input.title || '').trim();
  const text = String(input.body || '').replace(/\r\n?/g, '\n').trim();
  const body = tidyStaffMarks(text);
  if (body === null) return { error: 'Put each staff marker alone on its own line.' };
  if (!title) return { error: 'Give the article a title.' };
  if (title.length > MAX_TITLE) return { error: `The title is longer than ${MAX_TITLE} characters.` };
  if (!body) return { error: 'The article has no text.' };
  if (body.length > MAX_BODY) return { error: `The article is longer than ${MAX_BODY} characters.` };
  const category = input.category || 'other';
  if (!CATEGORIES.includes(category)) return { error: 'Unknown category.' };
  const audience = input.audience || 'all';
  if (!AUDIENCES.includes(audience)) return { error: 'Unknown audience.' };
  const modules = [...new Set(Array.isArray(input.modules) ? input.modules.map(String) : [])];
  if (modules.length > MAX_MODULES || modules.some(id => !MODULE_ID.test(id))) return { error: 'Unknown module.' };
  return { title, body, category, audience, modules };
}

async function withModules(pool, rows) {
  if (rows.length === 0) return [];
  const links = await pool.query(
    'SELECT article_id, module_id FROM help_article_modules WHERE article_id IN (?) ORDER BY module_id',
    [rows.map(r => r.id)]
  );
  return rows.map(row => ({ ...row, modules: links.filter(l => l.article_id === row.id).map(l => l.module_id) }));
}

// Text between "<!-- staff -->" and "<!-- /staff -->" lines is for staff, as in
// help files. An unclosed block hides the rest.
function withoutStaffText(body) {
  let hidden = false;
  return body.split('\n').filter(line => {
    const mark = line.trim();
    if (mark === '<!-- staff -->') { hidden = true; return false; }
    if (mark === '<!-- /staff -->') { hidden = false; return false; }
    return !hidden;
  }).join('\n');
}

// All articles this reader may see, with their text. `q` keeps those where
// every word is in the title or in the text this reader may see.
async function list(pool, { staff, q = '' }) {
  const rows = await pool.query(
    `SELECT id, title, body, category, audience, version, updated_at FROM help_articles
     ${staff ? '' : "WHERE audience = 'all'"} ORDER BY title, id`
  );
  const words = String(q).toLowerCase().split(/\s+/).filter(Boolean).slice(0, 8);
  const found = rows
    .map(row => (staff ? row : { ...row, body: withoutStaffText(row.body) }))
    .filter(row => words.every(word => `${row.title}\n${row.body}`.toLowerCase().includes(word)));
  return withModules(pool, found);
}

async function get(pool, id, { staff }) {
  const rows = await pool.query(
    'SELECT id, title, body, category, audience, version, updated_at FROM help_articles WHERE id = ?',
    [id]
  );
  if (rows.length === 0 || (!staff && rows[0].audience !== 'all')) return null;
  const row = staff ? rows[0] : { ...rows[0], body: withoutStaffText(rows[0].body) };
  return (await withModules(pool, [row]))[0];
}

async function transaction(pool, work) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await work(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

async function setModules(conn, id, modules) {
  await conn.query('DELETE FROM help_article_modules WHERE article_id = ?', [id]);
  for (const moduleId of modules) {
    await conn.query('INSERT INTO help_article_modules (article_id, module_id) VALUES (?, ?)', [id, moduleId]);
  }
}

function create(pool, article, userId) {
  return transaction(pool, async conn => {
    const result = await conn.query(
      'INSERT INTO help_articles (title, body, category, audience, created_by, updated_by) VALUES (?, ?, ?, ?, ?, ?)',
      [article.title, article.body, article.category, article.audience, userId, userId]
    );
    await setModules(conn, result.insertId, article.modules);
    return result.insertId;
  });
}

// false when someone else saved the article since `version` was read.
function update(pool, id, version, article, userId) {
  return transaction(pool, async conn => {
    const result = await conn.query(
      `UPDATE help_articles SET title = ?, body = ?, category = ?, audience = ?, updated_by = ?,
       updated_at = CURRENT_TIMESTAMP, version = version + 1 WHERE id = ? AND version = ?`,
      [article.title, article.body, article.category, article.audience, userId, id, version]
    );
    if (result.affectedRows !== 1) return false;
    await setModules(conn, id, article.modules);
    return true;
  });
}

async function remove(pool, id) {
  const result = await pool.query('DELETE FROM help_articles WHERE id = ?', [id]);
  return result.affectedRows === 1;
}

module.exports = { CATEGORIES, AUDIENCES, STAFF_ROLES, isStaff, readInput, list, get, create, update, remove };
