const crypto = require('crypto');
const { env } = require('../config/env');
const { getDb } = require('../config/db');

function hashSessionToken(rawToken) {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function getSessionCookieOptions() {
  const isProd = env.nodeEnv === 'production';
  return {
    httpOnly: true,
    sameSite: isProd ? 'none' : 'lax',
    secure: isProd,
    path: '/',
  };
}

function clearSessionCookie(res) {
  res.clearCookie(env.sessionCookieName, getSessionCookieOptions());
}

function verifyCsrfOrigin(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    return next();
  }

  if (req.get('sec-fetch-site') === 'cross-site') {
    return res.status(403).json({
      success: false,
      message: 'Forbidden cross-site request',
      errors: [],
    });
  }

  const origin = req.get('origin');
  if (origin) {
    if (origin !== env.frontendUrl) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden origin',
        errors: [],
      });
    }
    return next();
  }

  const referer = req.get('referer');
  if (referer) {
    try {
      if (new URL(referer).origin === env.frontendUrl) {
        return next();
      }
    } catch {
      // Invalid Referer falls through to 403
    }
    return res.status(403).json({
      success: false,
      message: 'Forbidden referer origin',
      errors: [],
    });
  }

  // Require Origin or Referer for cookie-authenticated state-changing requests
  if (req.cookies?.[env.sessionCookieName]) {
    return res.status(403).json({
      success: false,
      message: 'Missing origin header',
      errors: [],
    });
  }

  return next();
}

async function requireAuth(req, res, next) {
  try {
    const rawToken = req.cookies?.[env.sessionCookieName];
    if (!rawToken || typeof rawToken !== 'string') {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
        errors: [],
      });
    }

    const db = getDb();
    const tokenHash = hashSessionToken(rawToken);
    const now = new Date();

    const session = await db.collection('sessions').findOne({
      tokenHash,
      expiresAt: { $gt: now },
    });

    if (!session) {
      clearSessionCookie(res);
      return res.status(401).json({
        success: false,
        message: 'Session expired or invalid',
        errors: [],
      });
    }

    const operator = await db.collection('users').findOne({
      _id: session.userId,
      isActive: true,
    });

    const invalidatedByPasswordChange =
      operator?.passwordChangedAt &&
      session.createdAt < operator.passwordChangedAt;

    if (!operator || invalidatedByPasswordChange) {
      await db.collection('sessions').deleteOne({ _id: session._id });
      clearSessionCookie(res);
      return res.status(401).json({
        success: false,
        message: 'Session is no longer valid',
        errors: [],
      });
    }

    req.operator = {
      id: operator._id.toString(),
      name: operator.name,
      email: operator.email,
    };
    req.sessionId = session._id;
    return next();
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  hashSessionToken,
  getSessionCookieOptions,
  clearSessionCookie,
  verifyCsrfOrigin,
  requireAuth,
};
