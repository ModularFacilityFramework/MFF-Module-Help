// "Was this useful?" and "Report a problem" on help pages. A problem report is
// also sent to everyone who may open the Feedback page (core's Access page
// decides who that is); a yes/no answer is only recorded.
const MAX_MESSAGE = 2000;
const MAX_REPORTS_PER_HOUR = 10;
const NAME = /^[a-z0-9][a-z0-9_.-]{0,149}$/;

// Returns { error, status } or { ok: true }.
async function add(coreApi, user, input = {}) {
  const moduleId = String(input.module || '');
  const page = String(input.page || '');
  if (!NAME.test(moduleId) || moduleId.length > 64 || !NAME.test(page)) return { status: 400, error: 'Unknown help page.' };
  const { pool } = coreApi;

  if (typeof input.useful === 'boolean') {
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
