// "Was this useful?" and "Report a problem" on help pages. A problem report is
// also sent to everyone who may open the Feedback page (core's Access page
// decides who that is); a yes/no answer is only recorded.
const MAX_MESSAGE = 2000;
const MAX_REPORTS_PER_HOUR = 10;
const MAX_ANSWERS_PER_HOUR = 100;
const NAME = /^[a-z0-9][a-z0-9_.-]{0,149}$/;

// One person's messages are handled one at a time, so that requests sent
// together cannot all pass the hourly limits.
const queues = new Map();
function inTurn(userId, work) {
  const result = (queues.get(userId) || Promise.resolve()).then(work);
  const settled = result.catch(() => {}).then(() => {
    if (queues.get(userId) === settled) queues.delete(userId);
  });
  queues.set(userId, settled);
  return result;
}

// Returns { error, status } or { ok: true }.
function add(coreApi, user, input = {}) {
  return inTurn(user.id, () => store(coreApi, user, input));
}

async function store(coreApi, user, input) {
  const moduleId = String(input.module || '');
  const page = String(input.page || '');
  if (!NAME.test(moduleId) || moduleId.length > 64 || !NAME.test(page)) return { status: 400, error: 'Unknown help page.' };
  const { pool } = coreApi;

  if (typeof input.useful === 'boolean') {
    const [{ others }] = await pool.query(
      `SELECT COUNT(*) AS others FROM help_feedback WHERE user_id = ? AND kind IN ('useful', 'not_useful')
       AND created_at > NOW() - INTERVAL 1 HOUR AND NOT (module_id = ? AND page = ?)`,
      [user.id, moduleId, page]
    );
    if (Number(others) >= MAX_ANSWERS_PER_HOUR) return { status: 429, error: 'Too many answers in an hour. Try again later.' };
    // One answer per person and page: a new one replaces the old one.
    await pool.query(
      "DELETE FROM help_feedback WHERE user_id = ? AND module_id = ? AND page = ? AND kind IN ('useful', 'not_useful')",
      [user.id, moduleId, page]
    );
    await pool.query(
      'INSERT INTO help_feedback (module_id, page, kind, user_id) VALUES (?, ?, ?, ?)',
      [moduleId, page, input.useful ? 'useful' : 'not_useful', user.id]
    );
    return { ok: true };
  }

  const message = String(input.problem || '').trim();
  if (!message) return { status: 400, error: 'Say what the problem is.' };
  if (message.length > MAX_MESSAGE) return { status: 400, error: `Use at most ${MAX_MESSAGE} characters.` };
  const [{ n }] = await pool.query(
    "SELECT COUNT(*) AS n FROM help_feedback WHERE user_id = ? AND kind = 'problem' AND created_at > NOW() - INTERVAL 1 HOUR",
    [user.id]
  );
  if (Number(n) >= MAX_REPORTS_PER_HOUR) return { status: 429, error: 'Too many reports in an hour. Try again later.' };
  await pool.query(
    "INSERT INTO help_feedback (module_id, page, kind, message, user_id) VALUES (?, ?, 'problem', ?, ?)",
    [moduleId, page, message, user.id]
  );
  // The report is saved whether or not the e-mail goes out.
  try {
    const staff = await coreApi.listPageUsers('feedback');
    if (staff.length) {
      await coreApi.notify(staff.map(s => s.id), {
        title: `Help: problem reported on ${moduleId}/${page}`,
        message,
        link: '/help'
      });
    }
  } catch (err) {
    console.error('help: could not tell staff about a problem report:', err.message);
  }
  return { ok: true };
}

module.exports = { add, MAX_MESSAGE };
