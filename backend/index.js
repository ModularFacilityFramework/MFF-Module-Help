// Module entry point. mff-core's auto-loader (App_backend/src/core/services/moduleLoader.js)
// requires this file and calls register(coreApi) once at startup - see docs/MFF-Core_module-core-api.md
// for the full coreApi contract. This file is the ONLY place this module talks to core.
const express = require('express');
const manifest = require('../module.manifest.json');
const createModulePool = require('./config/database');
const registerHelpProvider = require('./lib/helpProvider');
const buildArticleRouter = require('./routes/articleRoutes');
const buildFeedbackRouter = require('./routes/feedbackRoutes');
const buildCryoemRouter = require('./routes/cryoemRoutes');

module.exports = function register(coreApi) {
  // backend/index.js shadows coreApi.pool with this module's own pool.
  const moduleApi = { ...coreApi, pool: createModulePool(coreApi.getModuleConfig()) };
  registerHelpProvider(coreApi, moduleApi);
  const router = express.Router();
  router.use(buildArticleRouter(moduleApi));
  router.use(buildFeedbackRouter(moduleApi));
  router.use(buildCryoemRouter(moduleApi));
  return {
    router,
    moduleId: manifest.id,
    label: manifest.label,
    version: manifest.version
  };
};
