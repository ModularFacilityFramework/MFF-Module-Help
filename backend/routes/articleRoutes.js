// Articles. Anyone with the module reads them (staff-only ones: staff and
// writers); writing needs the "write" page on core's Access page.
const express = require('express');
const articles = require('../lib/articles');

module.exports = function buildRouter(coreApi) {
  const router = express.Router();
  const { pool, authenticateToken } = coreApi;
  const mayWrite = coreApi.requirePage('write');

  const handle = fn => async (req, res) => {
    try {
      await fn(req, res);
    } catch (err) {
      console.error('help articles:', err.message);
      res.status(500).json({ error: 'Something went wrong. Try again.' });
    }
  };
  const seesStaff = async req => articles.isStaff(req.user) || coreApi.hasPage(req.user, 'write');
  const idOf = req => (/^\d{1,15}$/.test(req.params.id) ? Number(req.params.id) : 0);

  router.get('/articles', authenticateToken, handle(async (req, res) => {
    const rows = await articles.list(pool, { staff: await seesStaff(req), q: req.query.q || '' });
    res.json(rows.map(({ body, ...row }) => row)); // the list carries no text
  }));

  router.get('/articles/:id', authenticateToken, handle(async (req, res) => {
    const article = await articles.get(pool, idOf(req), { staff: await seesStaff(req) });
    if (!article) return res.status(404).json({ error: 'This article is not there any more.' });
    res.json(article);
  }));

  // Names for the module tags, and the modules a writer can tag an article
  // with: those this user may use.
  router.get('/article-modules', authenticateToken, handle(async (req, res) => {
    const modules = await coreApi.getModulesForUser(req.user);
    res.json([{ id: 'core', label: 'General (MFF itself)' }, ...modules.map(m => ({ id: m.id, label: m.label }))]);
  }));

  router.post('/articles', authenticateToken, mayWrite, handle(async (req, res) => {
    const article = articles.readInput(req.body);
    if (article.error) return res.status(400).json({ error: article.error });
    res.status(201).json({ id: await articles.create(pool, article, req.user.id) });
  }));

  router.put('/articles/:id', authenticateToken, mayWrite, handle(async (req, res) => {
    const article = articles.readInput(req.body);
    if (article.error) return res.status(400).json({ error: article.error });
    const saved = await articles.update(pool, idOf(req), Number(req.body.version) || 0, article, req.user.id);
    if (!saved) return res.status(409).json({ error: 'Someone else changed or deleted this article. Copy your text, then open the article again.' });
    res.json({ id: idOf(req) });
  }));

  router.delete('/articles/:id', authenticateToken, mayWrite, handle(async (req, res) => {
    if (!await articles.remove(pool, idOf(req))) return res.status(404).json({ error: 'This article is not there any more.' });
    res.json({ success: true });
  }));

  return router;
};
