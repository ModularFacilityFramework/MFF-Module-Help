// The only place that knows where tags are kept. Everything else holds a tag
// id. Core has no shared tags yet; when it does, this file is what changes
// (list, exists, create, rename, remove), and help_tags is mapped to core's ids
// by name. `db` is this module's own database (pool or connection).
const MAX_NAME = 100;
const TAKEN = { status: 409, error: 'There is already a tag with this name.' };

function readName(input = {}) {
  const name = String(input.name || '').trim().replace(/\s+/g, ' ');
  if (!name) return { error: 'Give the tag a name.' };
  if (name.length > MAX_NAME) return { error: `The name is longer than ${MAX_NAME} characters.` };
  return { name };
}

const list = db => db.query('SELECT id, name FROM help_tags ORDER BY name');

const exists = async (db, id) => (await db.query('SELECT id FROM help_tags WHERE id = ?', [id])).length === 1;

// The unique key ignores case, so "Screening" and "screening" are one tag.
async function unlessTaken(work) {
  try {
    return await work();
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return TAKEN;
    throw err;
  }
}

const create = (db, name) => unlessTaken(async () => ({ id: (await db.query('INSERT INTO help_tags (name) VALUES (?)', [name])).insertId }));

const rename = (db, id, name) => unlessTaken(async () => {
  const result = await db.query('UPDATE help_tags SET name = ? WHERE id = ?', [name, id]);
  return result.affectedRows === 1 ? { id } : { status: 404, error: 'This tag is not there any more.' };
});

// Takes the tag off the magnifications too (not left to the foreign key, which
// a database created before tags had ids would not have).
async function remove(pool, id) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query('UPDATE help_magnifications SET tag_id = NULL WHERE tag_id = ?', [id]);
    const result = await conn.query('DELETE FROM help_tags WHERE id = ?', [id]);
    await conn.commit();
    return result.affectedRows === 1;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

module.exports = { readName, list, exists, create, rename, remove };
