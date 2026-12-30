const { MongoClient } = require('mongodb');

let mongoClient = null;
let database = null;
let dbStatus = 'not_configured';

async function ensureIndexes(db) {
  await Promise.all([
    db.collection('users').createIndex({ email: 1 }, { unique: true }),
    db.collection('sessions').createIndex({ tokenHash: 1 }, { unique: true }),
    db
      .collection('sessions')
      .createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db.collection('leads').createIndex({ 'student.mobileNormalized': 1 }),
    db.collection('leads').createIndex({ isArchived: 1, createdAt: -1 }),
    db.collection('leads').createIndex({ status: 1, createdAt: -1 }),
    db.collection('courses').createIndex({ slug: 1 }, { unique: true }),
    db.collection('courses').createIndex({ isActive: 1 }),
    db.collection('leadsources').createIndex({ slug: 1 }, { unique: true }),
    db.collection('leadsources').createIndex({ isActive: 1 }),
    db.collection('followups').createIndex({ status: 1, scheduledAt: 1 }),
    db.collection('followups').createIndex({ leadId: 1, scheduledAt: 1 }),
    db.collection('activities').createIndex({ leadId: 1, createdAt: -1 }),
    db.collection('activities').createIndex({ createdAt: -1 }),
    db.collection('ai_conversations').createIndex({ operatorId: 1, updatedAt: -1 }),
    db.collection('ai_recommendations').createIndex({ status: 1, createdAt: -1 }),
    db.collection('ai_recommendations').createIndex({ leadId: 1, status: 1 }),
    db.collection('ai_recommendations').createIndex({ expiresAt: 1 }),
    db.collection('ai_message_drafts').createIndex({ leadId: 1, createdAt: -1 }),
    db
      .collection('ai_action_proposals')
      .createIndex({ operatorId: 1, status: 1, expiresAt: 1 }),
    db
      .collection('ai_action_audit_records')
      .createIndex({ operatorId: 1, createdAt: -1 }),
  ]);
}

async function connectDatabase(uri) {
  if (!uri) {
    dbStatus = 'not_configured';
    return null;
  }

  dbStatus = 'connecting';
  try {
    mongoClient = new MongoClient(uri, {
      serverSelectionTimeoutMS: 5000,
    });
    await mongoClient.connect();
    database = mongoClient.db();
    await database.command({ ping: 1 });
    await ensureIndexes(database);
    dbStatus = 'connected';
    return database;
  } catch (error) {
    dbStatus = 'disconnected';
    database = null;
    console.error('MongoDB connection failed:', error.message);
    return null;
  }
}

async function disconnectDatabase() {
  if (mongoClient) {
    await mongoClient.close();
    mongoClient = null;
  }
  database = null;
  dbStatus = 'disconnected';
}

function getDb() {
  if (!database) {
    const err = new Error('Database is not connected');
    err.status = 503;
    throw err;
  }
  return database;
}

function getMongoClient() {
  if (!mongoClient) {
    const err = new Error('Database client is not connected');
    err.status = 503;
    throw err;
  }
  return mongoClient;
}

async function runInTransaction(work) {
  const client = getMongoClient();
  const db = getDb();
  const session = client.startSession();
  let result;

  try {
    await session.withTransaction(async () => {
      result = await work({ db, session });
    });
    return result;
  } finally {
    await session.endSession();
  }
}

async function pingDatabase() {
  if (!database) {
    return dbStatus;
  }
  try {
    await database.command({ ping: 1 });
    dbStatus = 'connected';
  } catch {
    dbStatus = 'disconnected';
  }
  return dbStatus;
}

module.exports = {
  connectDatabase,
  disconnectDatabase,
  getDb,
  getMongoClient,
  runInTransaction,
  pingDatabase,
};
