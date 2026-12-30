const test = require('node:test');
const assert = require('node:assert/strict');
const { env } = require('../config/env');
const { verifyCsrfOrigin } = require('../middleware/requireAuth');
const { validateSearchParam, MAX_SEARCH_LENGTH } = require('../utils/http');
const { validateListLeadsQuery } = require('./leads');
const { validateListFollowUpsQuery } = require('./followups');
const { connectTestDatabase, extractDbNameFromUri } = require('../test-helpers/db');
const { getToolDefinitions } = require('./ai');

function runCsrf({ method = 'POST', headers = {}, cookies = {} }) {
  let nextCalled = false;
  let statusCode = null;
  let body = null;
  const normalizedHeaders = Object.fromEntries(
    Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v])
  );
  const req = {
    method,
    cookies,
    get: (name) => normalizedHeaders[name.toLowerCase()],
  };
  const res = {
    status(code) {
      statusCode = code;
      return this;
    },
    json(payload) {
      body = payload;
      return this;
    },
  };
  verifyCsrfOrigin(req, res, () => {
    nextCalled = true;
  });
  return { nextCalled, statusCode, body };
}

test('SEC-01: verifyCsrfOrigin enforces Origin, Referer, and Sec-Fetch-Site', () => {
  const cookie = { [env.sessionCookieName]: 'dummy-token' };

  // Safe methods bypass
  assert.equal(runCsrf({ method: 'GET', headers: { 'sec-fetch-site': 'cross-site' } }).nextCalled, true);

  // Cross-site Fetch Metadata blocked
  const crossSite = runCsrf({ headers: { 'sec-fetch-site': 'cross-site', origin: env.frontendUrl }, cookies: cookie });
  assert.equal(crossSite.nextCalled, false);
  assert.equal(crossSite.statusCode, 403);

  // Mismatched Origin blocked
  const badOrigin = runCsrf({ headers: { origin: 'https://evil.example' }, cookies: cookie });
  assert.equal(badOrigin.nextCalled, false);
  assert.equal(badOrigin.statusCode, 403);

  // Cookie present + missing Origin and Referer blocked
  const missingBoth = runCsrf({ cookies: cookie });
  assert.equal(missingBoth.nextCalled, false);
  assert.equal(missingBoth.statusCode, 403);

  // Malformed or mismatched Referer blocked
  const badReferer = runCsrf({ headers: { referer: 'https://evil.example/page' }, cookies: cookie });
  assert.equal(badReferer.nextCalled, false);
  assert.equal(badReferer.statusCode, 403);

  const malformedReferer = runCsrf({ headers: { referer: 'not-a-url' }, cookies: cookie });
  assert.equal(malformedReferer.nextCalled, false);
  assert.equal(malformedReferer.statusCode, 403);

  // Matching Origin or Referer allowed
  assert.equal(runCsrf({ headers: { origin: env.frontendUrl }, cookies: cookie }).nextCalled, true);
  assert.equal(runCsrf({ headers: { referer: `${env.frontendUrl}/leads` }, cookies: cookie }).nextCalled, true);

  // Unauthenticated CLI request (no cookie, no Origin/Referer) allowed
  assert.equal(runCsrf({}).nextCalled, true);
});

test('SEC-04: search query validation caps maximum length', () => {
  const tooLong = 'a'.repeat(MAX_SEARCH_LENGTH + 1);
  const errors = [];
  assert.equal(validateSearchParam(tooLong, errors), '');
  assert.equal(errors.length, 1);

  const leadRes = validateListLeadsQuery({ search: tooLong });
  assert.ok(leadRes.errors?.some((e) => e.field === 'search'));

  const fuRes = validateListFollowUpsQuery({ search: tooLong });
  assert.ok(fuRes.errors?.some((e) => e.field === 'search'));

  const ok = validateListLeadsQuery({ search: 'Aarav' });
  assert.equal(ok.errors, null);
  assert.equal(ok.data.search, 'Aarav');
});

test('SEC-03: /api/v1/ai/test-prompt is not mounted in production', async () => {
  const prevEnv = env.nodeEnv;
  const aiPath = require.resolve('./ai');
  const prevCached = require.cache[aiPath];
  try {
    env.nodeEnv = 'production';
    delete require.cache[aiPath];
    const { router } = require('./ai');
    const hasTestPrompt = router.stack.some(
      (layer) => layer.route?.path === '/test-prompt'
    );
    assert.equal(hasTestPrompt, false);
  } finally {
    env.nodeEnv = prevEnv;
    require.cache[aiPath] = prevCached;
  }
});

test('ENG-03: connectTestDatabase refuses live or non-test database URIs', async () => {
  const prevMain = env.mongodbUri;
  const prevTest = env.mongodbTestUri;
  try {
    assert.equal(extractDbNameFromUri('mongodb://localhost:27017/leadpilot_test?retryWrites=true'), 'leadpilot_test');

    env.mongodbTestUri = '';
    assert.equal(await connectTestDatabase(), null);

    env.mongodbUri = 'mongodb://localhost:27017/leadpilot_test';
    env.mongodbTestUri = 'mongodb://localhost:27017/leadpilot_test';
    await assert.rejects(() => connectTestDatabase(), /must be different from MONGODB_URI/);

    env.mongodbUri = 'mongodb://localhost:27017/leadpilot_prod';
    env.mongodbTestUri = 'mongodb://localhost:27017/leadpilot_staging';
    await assert.rejects(() => connectTestDatabase(), /must include "test"/);
  } finally {
    env.mongodbUri = prevMain;
    env.mongodbTestUri = prevTest;
  }
});

test('Analytics tools accept last_30_days/last_7_days aliases in schema', () => {
  const tools = getToolDefinitions(['read']);
  for (const name of [
    'get_crm_overview',
    'get_lead_conversion_analytics',
    'get_lead_source_analytics',
  ]) {
    const def = tools.find((t) => t.function.name === name);
    assert.ok(def, `Missing tool ${name}`);
    const allowed = def.function.parameters.properties.period.enum;
    assert.ok(allowed.includes('30d') && allowed.includes('last_30_days'));
    assert.ok(allowed.includes('7d') && allowed.includes('last_7_days'));
  }
});
