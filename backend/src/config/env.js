require('dotenv').config();

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5001,
  frontendUrl: (process.env.FRONTEND_URL || 'http://localhost:3000').replace(
    /\/+$/,
    ''
  ),
  mongodbUri: process.env.MONGODB_URI || '',
  mongodbTestUri: process.env.MONGODB_TEST_URI || '',
  sessionCookieName: process.env.SESSION_COOKIE_NAME || 'leadpilot_session',
  sessionTtlHours: Number(process.env.SESSION_TTL_HOURS) || 24,
  appTimezone: process.env.APP_TIMEZONE || 'Asia/Kolkata',
  demoMode: process.env.DEMO_MODE === 'true',
  demoOperatorEmail: (process.env.DEMO_OPERATOR_EMAIL || '')
    .trim()
    .toLowerCase(),
  groqApiKey: process.env.GROQ_API_KEY || '',
  groqModel: process.env.GROQ_MODEL || 'openai/gpt-oss-120b',
  aiTemperature: Number(process.env.AI_TEMPERATURE ?? 0.2),
  aiMaxCompletionTokens: Number(process.env.AI_MAX_COMPLETION_TOKENS) || 1024,
  aiReasoningEffort: process.env.AI_REASONING_EFFORT || 'medium',
  aiTimeoutMs: Number(process.env.AI_TIMEOUT_MS) || 20000,
  aiMaxToolIterations: Number(process.env.AI_MAX_TOOL_ITERATIONS) || 5,
};

module.exports = { env };
