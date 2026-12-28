const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const { env } = require('./config/env');
const { pingDatabase } = require('./config/db');
const { verifyCsrfOrigin } = require('./middleware/requireAuth');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');
const { router: authRoutes } = require('./modules/auth');
const { router: leadsRoutes } = require('./modules/leads');
const { router: activitiesRoutes } = require('./modules/activities');
const { router: followupsRoutes } = require('./modules/followups');
const { router: dashboardRoutes } = require('./modules/dashboard');
const { router: aiRoutes } = require('./modules/ai');

function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(helmet());
  app.use(
    cors({
      origin: env.frontendUrl,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());
  app.use(verifyCsrfOrigin);

  app.get('/', (_req, res) => {
    res.json({
      success: true,
      message: 'LeadPilot API is running',
      data: {
        healthEndpoint: '/api/v1/health',
      },
    });
  });

  app.get('/api/v1/health', async (_req, res) => {
    const dbStatus = await pingDatabase();

    res.status(200).json({
      success: true,
      message: 'Service is healthy',
      data: {
        status: 'ok',
        timestamp: new Date().toISOString(),
        uptimeSeconds: Number(process.uptime().toFixed(2)),
        database: {
          status: dbStatus,
        },
      },
    });
  });

  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/leads/:leadId/activities', activitiesRoutes);
  app.use('/api/v1/leads', leadsRoutes);
  app.use('/api/v1/followups', followupsRoutes);
  app.use('/api/v1/dashboard', dashboardRoutes);
  app.use('/api/v1/ai', aiRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
