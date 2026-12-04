// CryoEM reference. Reading needs the "cryoem" page on core's Access page;
// adding, changing and deleting need "write" as well.
const express = require('express');
const cryoem = require('../lib/cryoem');
const tags = require('../lib/tags');

module.exports = function buildRouter(coreApi) {
  const router = express.Router();
  const { pool, authenticateToken } = coreApi;
  const maySee = [authenticateToken, coreApi.requirePage('cryoem')];
  const mayWrite = [...maySee, coreApi.requirePage('write')];

  const handle = fn => async (req, res) => {
    try {
      await fn(req, res);
    } catch (err) {
      console.error('help cryoem:', err.message);
      res.status(500).json({ error: 'Something went wrong. Try again.' });
    }
  };
  const idOf = req => (/^\d{1,15}$/.test(req.params.id) ? Number(req.params.id) : 0);

  const sections = [
    { path: '/cryoem/magnifications', table: 'help_magnifications', list: cryoem.listMagnifications, read: cryoem.readMagnification, save: cryoem.saveMagnification },
    { path: '/cryoem/sessions', table: 'help_session_outcomes', list: cryoem.listSessions, read: cryoem.readSession, save: cryoem.saveSession }
  ];

  for (const { path, table, list, read, save } of sections) {
    router.get(path, ...maySee, handle(async (req, res) => res.json(await list(pool))));

    const write = handle(async (req, res) => {
      const { value, error } = read(req.body);
      if (error) return res.status(400).json({ error });
      const creating = req.params.id === undefined;
      const id = await save(pool, creating ? null : idOf(req), Number(req.body.version) || 0, value);
      if (id === null) return res.status(409).json({ error: 'Someone else changed or deleted this entry. Cancel and open it again.' });
      res.status(creating ? 201 : 200).json({ id });
    });
    router.post(path, ...mayWrite, write);
    router.put(`${path}/:id`, ...mayWrite, write);

    router.delete(`${path}/:id`, ...mayWrite, handle(async (req, res) => {
      if (!await cryoem.remove(pool, table, idOf(req))) return res.status(404).json({ error: 'This entry is not there any more.' });
      res.json({ success: true });
    }));
  }

  // Tags for the magnifications. Same two checks as the rest of the reference.
  router.get('/cryoem/tags', ...maySee, handle(async (req, res) => res.json(await tags.list(pool))));

  const saveTag = handle(async (req, res) => {
    const { name, error } = tags.readName(req.body);
    if (error) return res.status(400).json({ error });
    const creating = req.params.id === undefined;
    const result = creating ? await tags.create(pool, name) : await tags.rename(pool, idOf(req), name);
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.status(creating ? 201 : 200).json({ id: result.id });
  });
  router.post('/cryoem/tags', ...mayWrite, saveTag);
  router.put('/cryoem/tags/:id', ...mayWrite, saveTag);

  router.delete('/cryoem/tags/:id', ...mayWrite, handle(async (req, res) => {
    if (!await tags.remove(pool, idOf(req))) return res.status(404).json({ error: 'This tag is not there any more.' });
    res.json({ success: true });
  }));

  return router;
};
