require('dotenv').config();

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5001,
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:3000',
  mongodbUri: process.env.MONGODB_URI || '',
  sessionCookieName: process.env.SESSION_COOKIE_NAME || 'leadpilot_session',
  sessionTtlHours: Number(process.env.SESSION_TTL_HOURS) || 24,
  appTimezone: process.env.APP_TIMEZONE || 'Asia/Kolkata',
};

module.exports = { env };
