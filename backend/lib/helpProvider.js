// Hands the staff-written articles to core's help (core v0.1.305), which shows
// each one in the help of the modules it is tagged with (general ones under
// core), searches them, and sends their feedback buttons' answers back here.
const articles = require('./articles');
const feedback = require('./feedback');

const MAX_ARTICLES = 500; // core's limit

// coreApi is core's own object; moduleApi is the same with this module's pool.
module.exports = function registerHelpProvider(coreApi, moduleApi) {
  if (typeof coreApi.registerHelpProvider !== 'function') return; // older core
  coreApi.registerHelpProvider({
    // Everything, with its audience: core decides who sees what.
    list: async () => {
      const rows = await articles.list(moduleApi.pool, { staff: true });
      return rows.slice(0, MAX_ARTICLES).map(a => ({
        id: a.id, title: a.title, text: a.body, updated: a.updated_at, audience: a.audience, modules: a.modules
      }));
    },
    feedback: async (user, message) => {
      const result = await feedback.add(moduleApi, user, message);
      if (result.error) throw new Error(result.error);
    }
  });
};
