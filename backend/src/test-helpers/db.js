const { env } = require('../config/env');
const { connectDatabase, disconnectDatabase } = require('../config/db');

function extractDbNameFromUri(uri) {
  try {
    const parsed = new URL(uri);
    return parsed.pathname.replace(/^\/+/, '').split('/')[0] || '';
  } catch {
    return '';
  }
}

async function connectTestDatabase() {
  const testUri = env.mongodbTestUri.trim();
  if (!testUri) {
    return null;
  }

  if (env.mongodbUri && testUri === env.mongodbUri.trim()) {
    throw new Error(
      'Refusing to run tests: MONGODB_TEST_URI must be different from MONGODB_URI'
    );
  }

  const dbName = extractDbNameFromUri(testUri);
  if (!dbName || !/test/i.test(dbName)) {
    throw new Error(
      `Refusing to run tests: test database name "${dbName || '(empty)'}" must include "test"`
    );
  }

  return connectDatabase(testUri);
}

module.exports = {
  connectTestDatabase,
  disconnectDatabase,
  extractDbNameFromUri,
};
