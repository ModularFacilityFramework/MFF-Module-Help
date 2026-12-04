// Staff-written articles: reading, searching and saving. `pool` is this
// module's own database.
const CATEGORIES = ['procedure', 'policy', 'other'];
const AUDIENCES = ['all', 'staff'];
// Same roles core treats as staff in help (docs/help/README.md).
const STAFF_ROLES = ['developer', 'administrator', 'facility_manager', 'facility_staff'];
const MAX_TITLE = 200;
// Small enough for an unsaved draft to fit in core's page state (64 KB).
const MAX_BODY = 40000; // characters
const MODULE_ID = /^[a-z0-9][a-z0-9_.-]{0,63}$/;

const isStaff = user => (user.roles || []).some(role => STAFF_ROLES.includes(role));

// Returns { error } or the cleaned article.
function readInput(input = {}) {
  const title = String(input.title || '').trim();
  const body = String(input.body || '').replace(/\r\n/g, '\n').trim();
  if (!title) return { error: 'Give the article a title.' };
  if (title.length > MAX_TITLE) return { error: `The title is longer than ${MAX_TITLE} characters.` };
  if (!body) return { error: 'The article has no text.' };
  if (body.length > MAX_BODY) return { error: `The article is longer than ${MAX_BODY} characters.` };
  const category = input.category || 'other';
  if (!CATEGORIES.includes(category)) return { error: 'Unknown category.' };
  const audience = input.audience || 'all';
  if (!AUDIENCES.includes(audience)) return { error: 'Unknown audience.' };
  const modules = [...new Set(Array.isArray(input.modules) ? input.modules.map(String) : [])];
  if (modules.some(id => !MODULE_ID.test(id))) return { error: 'Unknown module.' };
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

// All articles this reader may see. `q` matches every word in title or text.
async function list(pool, { staff, q = '', withBody = false }) {
  const where = [];
  const params = [];
  if (!staff) where.push("audience = 'all'");
  for (const word of String(q).split(/\s+/).filter(Boolean).slice(0, 8)) {
    const like = `%${word.replace(/[\\%_]/g, '\\$&')}%`;
    where.push('(title LIKE ? OR body LIKE ?)');
    params.push(like, like);
  }
  const rows = await pool.query(
    `SELECT id, title, category, audience, version, updated_at${withBody ? ', body' : ''} FROM help_articles
     ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY title, id`,
    params
  );
  return withModules(pool, rows);
}

async function get(pool, id, { staff }) {
  const rows = await pool.query(
    'SELECT id, title, body, category, audience, version, updated_at FROM help_articles WHERE id = ?',
    [id]
  );
  if (rows.length === 0 || (!staff && rows[0].audience !== 'all')) return null;
  return (await withModules(pool, [rows[0]]))[0];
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
