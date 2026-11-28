const mariadb = require('mariadb');

// This module's own database and credentials, provisioned by mff-core at
// Install/Update into its one App_backend/.env and read only through
// coreApi.getModuleConfig() (MODULE_HELP_ prefix already stripped). A module
// never reads an .env file itself - see docs/MFF-Core_env-policy.md.
module.exports = function createModulePool(config) {
  return mariadb.createPool({
    host: config.DB_HOST || '127.0.0.1',
    user: config.DB_USER,
    password: config.DB_PASSWORD,
    database: config.DB_NAME,
    connectionLimit: Number(config.DB_CONNECTION_LIMIT) || 5,
    bigIntAsNumber: true,
    insertIdAsNumber: true
  });
};
