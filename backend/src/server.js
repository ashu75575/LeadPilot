const { env } = require('./config/env');
const { connectDatabase, disconnectDatabase } = require('./config/db');
const { createApp } = require('./app');

async function startServer() {
  if (!process.env.NODE_ENV) {
    console.warn(
      'WARNING: NODE_ENV is not set; defaulting to "development". Set NODE_ENV=production in production deployments.'
    );
  }
  await connectDatabase(env.mongodbUri);

  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`Backend server listening on http://localhost:${env.port}`);
  });

  const shutdown = () => {
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startServer().catch(async (err) => {
  console.error('Failed to start server:', err);
  await disconnectDatabase();
  process.exit(1);
});
