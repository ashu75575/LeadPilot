const test = require('node:test');
const assert = require('node:assert/strict');
const { env } = require('../config/env');
const { connectTestDatabase, disconnectDatabase } = require('../test-helpers/db');
const {
  validateCreateManualActivity,
  listLeadActivities,
  recordManualActivity,
} = require('./activities');
const {
  getLeadCatalogOptions,
  createLead,
  updateLead,
  changeLeadStatus,
  deleteLead,
} = require('./leads');
const {
  createFollowUp,
  completeFollowUp,
} = require('./followups');

test('validateCreateManualActivity allows only manual communication types', () => {
  for (const type of ['CALL', 'WHATSAPP', 'EMAIL', 'MEETING', 'NOTE']) {
    const res = validateCreateManualActivity({ type, description: 'Spoke with student' });
    assert.equal(res.errors, null);
    assert.equal(res.data.type, type);
  }

  const systemAttempt = validateCreateManualActivity({
    type: 'LEAD_CREATED',
    description: 'Spoofed event',
  });
  assert.ok(systemAttempt.errors?.some((e) => e.field === 'type'));

  const emptyDesc = validateCreateManualActivity({ type: 'CALL', description: '   ' });
  assert.ok(emptyDesc.errors?.some((e) => e.field === 'description'));
});

test('timeline tracks creation, updates, status changes, follow-ups, and communications per lead in chronological order', async (t) => {
  const db = await connectTestDatabase();
  if (!db) {
    t.skip('MONGODB_TEST_URI not configured or unreachable');
    return;
  }

  let leadAId = null;
  let leadBId = null;

  try {
    const options = await getLeadCatalogOptions();
    const operator = await db.collection('users').findOne({ isActive: true });
    assert.ok(operator, 'Expected an active operator user');
    const actorId = operator._id.toString();

    // Lead A: create -> update -> status changes -> follow-up schedule & complete -> manual WhatsApp
    const leadA = await createLead(
      {
        fullName: 'Timeline Lead A',
        mobile: '9888811111',
        courseId: options.courses[0].id,
        sourceId: options.sources[0].id,
        priority: 'LOW',
        confirmDuplicate: true,
        duplicateReason: 'Automated timeline test A',
      },
      actorId
    );
    leadAId = leadA.id;

    await updateLead(
      leadAId,
      { location: 'Pune', priority: 'HIGH' },
      actorId
    );
    await changeLeadStatus(
      leadAId,
      { status: 'CONTACTED', note: 'Initial intro call' },
      actorId
    );
    await changeLeadStatus(
      leadAId,
      { status: 'INTERESTED', note: 'Requested fee structure' },
      actorId
    );

    const fu = await createFollowUp(
      {
        leadId: leadAId,
        scheduledAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        communicationMethod: 'CALL',
        purpose: 'Share scholarship details',
      },
      actorId
    );
    await completeFollowUp({
      id: fu.id,
      outcome: 'Shared brochure',
      completionRemarks: 'Will decide Friday',
      actorId,
    });
    await recordManualActivity({
      leadId: leadAId,
      actorId,
      type: 'WHATSAPP',
      description: 'Sent fee PDF on WhatsApp',
    });

    // Lead B: create -> manual Call -> convert -> reopen -> lost
    const leadB = await createLead(
      {
        fullName: 'Timeline Lead B',
        mobile: '9888822222',
        courseId: options.courses[0].id,
        sourceId: options.sources[0].id,
        priority: 'MEDIUM',
        confirmDuplicate: true,
        duplicateReason: 'Automated timeline test B',
      },
      actorId
    );
    leadBId = leadB.id;

    await recordManualActivity({
      leadId: leadBId,
      actorId,
      type: 'CALL',
      description: 'Parent inquired about batch timings',
    });
    await changeLeadStatus(
      leadBId,
      {
        status: 'CONVERTED',
        admission: {
          admissionDate: new Date(),
          enrolledCourseName: options.courses[0].name,
          finalFee: 90000,
        },
      },
      actorId
    );
    await changeLeadStatus(
      leadBId,
      { status: 'INTERESTED', reopenReason: 'Batch deferred by student' },
      actorId
    );
    await changeLeadStatus(
      leadBId,
      {
        status: 'LOST',
        loss: { reason: 'Joined another institute', remarks: null },
      },
      actorId
    );

    // Check Lead A ascending and descending order
    const timelineAAsc = await listLeadActivities({
      leadId: leadAId,
      page: 1,
      limit: 50,
      order: 'asc',
    });
    const typesAAsc = timelineAAsc.items.map((i) => i.type);
    assert.deepEqual(typesAAsc, [
      'LEAD_CREATED',
      'LEAD_UPDATED',
      'LEAD_STATUS_CHANGED',
      'LEAD_STATUS_CHANGED',
      'FOLLOW_UP_SCHEDULED',
      'FOLLOW_UP_COMPLETED',
      'WHATSAPP',
    ]);
    assert.ok(timelineAAsc.items.every((i) => i.leadId === leadAId));

    const timelineADesc = await listLeadActivities({
      leadId: leadAId,
      page: 1,
      limit: 50,
      order: 'desc',
    });
    assert.deepEqual(
      timelineADesc.items.map((i) => i.type),
      [...typesAAsc].reverse()
    );

    // Check Lead B isolation & terminal lifecycle events
    const timelineBAsc = await listLeadActivities({
      leadId: leadBId,
      page: 1,
      limit: 50,
      order: 'asc',
    });
    assert.deepEqual(
      timelineBAsc.items.map((i) => i.type),
      [
        'LEAD_CREATED',
        'CALL',
        'LEAD_CONVERTED',
        'LEAD_REOPENED',
        'LEAD_LOST',
      ]
    );
    assert.ok(timelineBAsc.items.every((i) => i.leadId === leadBId));

    const convertedEvent = timelineBAsc.items.find(
      (i) => i.type === 'LEAD_CONVERTED'
    );
    assert.equal(convertedEvent.previousValue.status, 'NEW');
    assert.equal(convertedEvent.newValue.status, 'CONVERTED');
  } finally {
    if (leadAId) await deleteLead(leadAId).catch(() => {});
    if (leadBId) await deleteLead(leadBId).catch(() => {});
    await disconnectDatabase();
  }
});
