const crypto = require('crypto');
const argon2 = require('argon2');
const express = require('express');
const rateLimit = require('express-rate-limit');
const { env } = require('../config/env');
const { getDb } = require('../config/db');
const {
  requireAuth,
  hashSessionToken,
  getSessionCookieOptions,
  clearSessionCookie,
} = require('../middleware/requireAuth');

// --- Validation ---

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateLogin(body) {
  const input = body && typeof body === 'object' ? body : {};
  const errors = [];

  const rawEmail = input.email;
  const email = typeof rawEmail === 'string' ? rawEmail.trim() : '';
  if (typeof rawEmail !== 'string') {
    errors.push({ field: 'email', message: 'Email is required' });
  } else if (!EMAIL_REGEX.test(email)) {
    errors.push({ field: 'email', message: 'Enter a valid email address' });
  }

  const password = input.password;
  if (typeof password !== 'string' || password.length === 0) {
    errors.push({ field: 'password', message: 'Password is required' });
  } else if (password.length > 128) {
    errors.push({ field: 'password', message: 'Password is too long' });
  }

  if (errors.length > 0) {
    return { data: null, errors };
  }

  return { data: { email, password }, errors: null };
}

// --- Service ---

async function hashPassword(plainPassword) {
  return argon2.hash(plainPassword, { type: argon2.argon2id });
}

async function verifyPassword(hash, plainPassword) {
  try {
    return await argon2.verify(hash, plainPassword);
  } catch {
    return false;
  }
}

async function loginOperator({ email, password }) {
  const db = getDb();
  const normalizedEmail = email.trim().toLowerCase();

  const operator = await db.collection('users').findOne({
    email: normalizedEmail,
  });

  if (!operator || !operator.isActive || !operator.passwordHash) {
    return null;
  }

  const valid = await verifyPassword(operator.passwordHash, password);
  if (!valid) {
    return null;
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashSessionToken(rawToken);
  const now = new Date();
  const expiresAt = new Date(
    now.getTime() + env.sessionTtlHours * 60 * 60 * 1000
  );

  await db.collection('sessions').insertOne({
    userId: operator._id,
    tokenHash,
    createdAt: now,
    expiresAt,
  });

  return {
    token: rawToken,
    expiresAt,
    operator: {
      id: operator._id.toString(),
      name: operator.name,
      email: operator.email,
    },
  };
}

async function loginDemoOperator() {
  if (!env.demoMode || !env.demoOperatorEmail) {
    return null;
  }

  const db = getDb();
  const operator = await db.collection('users').findOne({
    email: env.demoOperatorEmail,
    isActive: true,
  });

  if (!operator) {
    return null;
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashSessionToken(rawToken);
  const now = new Date();
  const expiresAt = new Date(
    now.getTime() + env.sessionTtlHours * 60 * 60 * 1000
  );

  await db.collection('sessions').insertOne({
    userId: operator._id,
    tokenHash,
    createdAt: now,
    expiresAt,
  });

  return {
    token: rawToken,
    expiresAt,
    operator: {
      id: operator._id.toString(),
      name: operator.name,
      email: operator.email,
    },
  };
}

async function logoutSession(rawToken) {
  if (!rawToken || typeof rawToken !== 'string') {
    return;
  }

  const db = getDb();
  const tokenHash = hashSessionToken(rawToken);
  await db.collection('sessions').deleteOne({ tokenHash });
}

// --- Routes ---

const router = express.Router();

const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many login attempts. Please try again later.',
    errors: [],
  },
});

router.post('/login', loginRateLimiter, async (req, res, next) => {
  try {
    const { data, errors } = validateLogin(req.body);
    if (errors) {
      return res.status(400).json({
        success: false,
        message: 'Invalid login input',
        errors,
      });
    }

    const result = await loginOperator(data);
    if (!result) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
        errors: [],
      });
    }

    res.cookie(env.sessionCookieName, result.token, {
      ...getSessionCookieOptions(),
      expires: result.expiresAt,
    });

    return res.status(200).json({
      success: true,
      message: 'Signed in successfully',
      data: {
        operator: result.operator,
      },
    });
  } catch (err) {
    return next(err);
  }
});

const demoRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many demo login attempts. Please try again later.',
    errors: [],
  },
});

router.get('/demo-status', (_req, res) => {
  return res.status(200).json({
    success: true,
    message: 'Demo status',
    data: {
      demoMode: env.demoMode && Boolean(env.demoOperatorEmail),
    },
  });
});

router.post('/demo', demoRateLimiter, async (_req, res, next) => {
  try {
    if (!env.demoMode || !env.demoOperatorEmail) {
      return res.status(403).json({
        success: false,
        message: 'Demo mode is not enabled on this deployment.',
        errors: [],
      });
    }

    const result = await loginDemoOperator();
    if (!result) {
      return res.status(404).json({
        success: false,
        message: 'Demo operator account is not provisioned yet.',
        errors: [],
      });
    }

    res.cookie(env.sessionCookieName, result.token, {
      ...getSessionCookieOptions(),
      expires: result.expiresAt,
    });

    return res.status(200).json({
      success: true,
      message: 'Signed in to demo workspace',
      data: {
        operator: result.operator,
      },
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/logout', async (req, res, next) => {
  try {
    const rawToken = req.cookies?.[env.sessionCookieName];
    await logoutSession(rawToken);
    clearSessionCookie(res);

    return res.status(200).json({
      success: true,
      message: 'Signed out successfully',
      data: null,
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/me', requireAuth, (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Authenticated operator',
    data: {
      operator: req.operator,
    },
  });
});

module.exports = {
  router,
  validateLogin,
  hashPassword,
  verifyPassword,
  loginOperator,
  loginDemoOperator,
  logoutSession,
};
