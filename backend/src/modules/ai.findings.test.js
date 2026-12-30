const test = require('node:test');
const assert = require('node:assert/strict');
const { ObjectId } = require('mongodb');
const { env } = require('../config/env');
const { connectDatabase, disconnectDatabase } = require('../config/db');
const {
  resolveExplicitDateRange,
  isLeadInOperatorScope,
  executeRegisteredTool,
  buildStructuredFindingResponse,
  persistConversationTurn,
  getConversationById,
  createActionProposal,
} = require('./ai');

test('resolveExplicitDateRange resolves presets to explicit YYYY-MM-DD bounds and rejects reversed dates', () => {
  const refNow = new Date('2026-12-30T10:00:00+05:30');

  const lastMonth = resolveExplicitDateRange({
    preset: 'last_month',
    now: refNow,
    timezone: 'Asia/Kolkata',
  });
  assert.equal(lastMonth.fromDate, '2026-11-01');
  assert.equal(lastMonth.toDate, '2026-11-30');
  assert.equal(lastMonth.label, '2026-11-01 to 2026-11-30');
  assert.ok(lastMonth.startUtc instanceof Date);
  assert.ok(lastMonth.endExclusiveUtc instanceof Date);

  const last3 = resolveExplicitDateRange({
    preset: 'last_3_months',
    now: refNow,
    timezone: 'Asia/Kolkata',
  });
  assert.equal(last3.fromDate, '2026-09-30');
  assert.equal(last3.toDate, '2026-12-30');
  assert.equal(last3.label, '2026-09-30 to 2026-12-30');

  assert.throws(
    () =>
      resolveExplicitDateRange({
        fromDate: '2026-12-15',
        toDate: '2026-12-01',
        timezone: 'Asia/Kolkata',
      }),
    (err) => err.status === 400
  );
});

test('isLeadInOperatorScope enforces ownerId/operatorId when present', () => {
  const opA = new ObjectId().toString();
  const opB = new ObjectId().toString();

  assert.equal(isLeadInOperatorScope({ _id: new ObjectId() }, opA), true);
  assert.equal(isLeadInOperatorScope({ ownerId: opA }, opA), true);
  assert.equal(isLeadInOperatorScope({ ownerId: opB }, opA), false);
  assert.equal(isLeadInOperatorScope({ operatorId: opB }, opA), false);
  assert.equal(isLeadInOperatorScope(null, opA), false);
});

test('present_lead_finding rejects invalid model payloads cleanly via Zod', async () => {
  const opId = new ObjectId().toString();

  const missingInterp = await executeRegisteredTool({
    name: 'present_lead_finding',
    rawArguments: JSON.stringify({ leadIds: [] }),
    context: { operatorId: opId, source: 'ai_test' },
    allowedPermissions: ['read'],
  });
  assert.equal(missingInterp.ok, false);
  assert.equal(missingInterp.error, 'Invalid tool arguments');

  const badDate = await executeRegisteredTool({
    name: 'present_lead_finding',
    rawArguments: JSON.stringify({
      interpretation: 'Summary',
      fromDate: 'not-a-date',
    }),
    context: { operatorId: opId, source: 'ai_test' },
    allowedPermissions: ['read'],
  });
  assert.equal(badDate.ok, false);
  assert.equal(badDate.error, 'Invalid tool arguments');
});

test('lostAt filtering, archived leads, LEAD_LOST fallback, ID rejection, old conversations, and no pre-approval writes', async (t) => {
  if (!env.mongodbUri) {
    t.skip('MONGODB_URI not configured');
    return;
  }
  const db = await connectDatabase(env.mongodbUri);
  if (!db) {
    t.skip('Could not connect to MongoDB');
    return;
  }

  const opId = new ObjectId().toString();
  const otherOpId = new ObjectId().toString();
  const createdLeadIds = [];
  const createdConvIds = [];
  const createdProposalIds = [];

  try {
    const inRangeLostId = new ObjectId();
    const archivedLostId = new ObjectId();
    const activityFallbackLostId = new ObjectId();
    const unknownDateLostId = new ObjectId();
    const outOfRangeLostId = new ObjectId();
    const otherScopeLostId = new ObjectId();
    const activeLeadId = new ObjectId();

    createdLeadIds.push(
      inRangeLostId,
      archivedLostId,
      activityFallbackLostId,
      unknownDateLostId,
      outOfRangeLostId,
      otherScopeLostId,
      activeLeadId
    );

    // Use a narrow, unique future test window (2099-05-01..2099-05-31) so existing DB rows never pollute counts
    await db.collection('leads').insertMany([
      {
        _id: inRangeLostId,
        student: { fullName: 'Test Lost In Range', mobile: '9990001001', mobileNormalized: '9990001001' },
        course: { nameSnapshot: 'Test Course A' },
        source: { nameSnapshot: 'Website' },
        status: 'LOST',
        priority: 'HIGH',
        loss: { reason: null, remarks: null },
        isArchived: false,
        // createdAt far outside range to prove filtering uses lostAt, NOT createdAt
        createdAt: new Date('2020-01-10T08:00:00Z'),
        lostAt: new Date('2099-05-10T10:00:00Z'),
        updatedAt: new Date('2099-05-10T10:00:00Z'),
      },
      {
        _id: archivedLostId,
        student: { fullName: 'Test Archived Lost', mobile: '9990001002', mobileNormalized: '9990001002' },
        course: { nameSnapshot: 'Test Course B' },
        source: { nameSnapshot: 'Referral' },
        status: 'LOST',
        priority: 'MEDIUM',
        loss: { reason: 'Joined competitor', remarks: 'Picked another batch' },
        isArchived: true,
        createdAt: new Date('2099-04-01T08:00:00Z'),
        lostAt: new Date('2099-05-12T10:00:00Z'),
        updatedAt: new Date('2099-05-12T10:00:00Z'),
      },
      {
        _id: activityFallbackLostId,
        student: { fullName: 'Test Activity Fallback', mobile: '9990001003', mobileNormalized: '9990001003' },
        course: { nameSnapshot: 'Test Course C' },
        source: { nameSnapshot: 'Instagram' },
        status: 'LOST',
        priority: 'LOW',
        loss: { reason: 'Fee too high', remarks: null },
        isArchived: false,
        createdAt: new Date('2099-01-01T08:00:00Z'),
        lostAt: null,
        updatedAt: new Date('2099-05-15T10:00:00Z'),
      },
      {
        _id: unknownDateLostId,
        student: { fullName: 'Test Unknown Loss Date', mobile: '9990001004', mobileNormalized: '9990001004' },
        course: { nameSnapshot: 'Test Course D' },
        source: { nameSnapshot: 'Walk-in' },
        status: 'LOST',
        priority: 'LOW',
        loss: null,
        isArchived: false,
        createdAt: new Date('2099-05-14T08:00:00Z'),
        lostAt: null,
        updatedAt: new Date('2099-05-14T08:00:00Z'),
      },
      {
        _id: outOfRangeLostId,
        student: { fullName: 'Test Out Of Range', mobile: '9990001005', mobileNormalized: '9990001005' },
        course: { nameSnapshot: 'Test Course E' },
        source: { nameSnapshot: 'Website' },
        status: 'LOST',
        priority: 'MEDIUM',
        loss: { reason: 'Relocated', remarks: null },
        isArchived: false,
        createdAt: new Date('2099-05-10T08:00:00Z'),
        lostAt: new Date('2099-07-10T10:00:00Z'),
        updatedAt: new Date('2099-07-10T10:00:00Z'),
      },
      {
        _id: otherScopeLostId,
        ownerId: otherOpId,
        student: { fullName: 'Test Other Scope', mobile: '9990001006', mobileNormalized: '9990001006' },
        course: { nameSnapshot: 'Test Course F' },
        source: { nameSnapshot: 'Website' },
        status: 'LOST',
        priority: 'HIGH',
        loss: { reason: 'Private', remarks: null },
        isArchived: false,
        createdAt: new Date('2099-05-05T08:00:00Z'),
        lostAt: new Date('2099-05-11T10:00:00Z'),
        updatedAt: new Date('2099-05-11T10:00:00Z'),
      },
      {
        _id: activeLeadId,
        student: { fullName: 'Test Active Proposal Lead', mobile: '9990001007', mobileNormalized: '9990001007' },
        course: { nameSnapshot: 'Test Course G' },
        source: { nameSnapshot: 'Website' },
        status: 'INTERESTED',
        priority: 'HIGH',
        loss: null,
        isArchived: false,
        createdAt: new Date('2026-12-20T08:00:00Z'),
        lostAt: null,
        updatedAt: new Date('2026-12-20T08:00:00Z'),
      },
    ]);

    await db.collection('activities').insertOne({
      leadId: activityFallbackLostId,
      type: 'LEAD_LOST',
      description: 'Marked lead as lost: Fee too high',
      createdAt: new Date('2099-05-15T10:00:00Z'),
    });

    // 1. search_leads filters by lostAt (using LEAD_LOST fallback, including archived, excluding unknown date & other scope)
    const searchRes = await executeRegisteredTool({
      name: 'search_leads',
      rawArguments: JSON.stringify({
        status: 'LOST',
        archiveScope: 'all',
        lostFrom: '2099-05-01',
        lostTo: '2099-05-31',
      }),
      context: { operatorId: opId, source: 'ai_test' },
      allowedPermissions: ['read'],
    });
    assert.equal(searchRes.ok, true);
    assert.equal(searchRes.data.dateRange.fromDate, '2099-05-01');
    assert.equal(searchRes.data.dateRange.toDate, '2099-05-31');
    // 3 match in scope: inRangeLostId, archivedLostId, activityFallbackLostId
    assert.equal(searchRes.data.total, 3);
    assert.ok(searchRes.data.excludedUnknownDateCount >= 1);
    const returnedIds = new Set(searchRes.data.leads.map((l) => l.id));
    assert.ok(returnedIds.has(inRangeLostId.toString()));
    assert.ok(returnedIds.has(archivedLostId.toString()));
    assert.ok(returnedIds.has(activityFallbackLostId.toString()));
    assert.equal(returnedIds.has(outOfRangeLostId.toString()), false);
    assert.equal(returnedIds.has(unknownDateLostId.toString()), false);
    assert.equal(returnedIds.has(otherScopeLostId.toString()), false);

    // 2. present_lead_finding: server counts full sampleSize (3), shows "Showing X of Y", keeps archived, rejects bad IDs, leaves missing lossReason null
    const unknownId = new ObjectId().toString();
    const structured = await buildStructuredFindingResponse(
      {
        interpretation: 'Price and competitor choices appear in recorded notes.',
        leadIds: [
          inRangeLostId.toString(),
          archivedLostId.toString(),
          unknownId,
          'not-an-objectid',
          outOfRangeLostId.toString(),
          otherScopeLostId.toString(),
          unknownDateLostId.toString(),
        ],
        statusFilter: 'LOST',
        dateField: 'lostAt',
        fromDate: '2099-05-01',
        toDate: '2099-05-31',
        includeArchived: true,
      },
      { operatorId: opId, source: 'ai_test' }
    );

    assert.equal(structured.sampleSize, 3);
    assert.equal(structured.shownCount, 2);
    assert.equal(structured.isTruncated, true);
    assert.match(structured.heading, /3 lost leads matched between 2099-05-01 and 2099-05-31/i);
    assert.match(structured.heading, /Showing 2 of 3/i);

    const hydratedInRange = structured.leads.find((l) => l.id === inRangeLostId.toString());
    assert.ok(hydratedInRange);
    assert.equal(hydratedInRange.lossReason, null); // never invented

    const hydratedArchived = structured.leads.find((l) => l.id === archivedLostId.toString());
    assert.ok(hydratedArchived);
    assert.equal(hydratedArchived.isArchived, true);
    assert.equal(hydratedArchived.lossReason, 'Joined competitor');

    const reasonsById = new Map(structured.rejectedLeadIds.map((r) => [r.id, r.reason]));
    assert.equal(reasonsById.get(unknownId), 'not_found');
    assert.equal(reasonsById.get('not-an-objectid'), 'invalid_id');
    assert.equal(reasonsById.get(outOfRangeLostId.toString()), 'out_of_date_range');
    assert.equal(reasonsById.get(otherScopeLostId.toString()), 'out_of_scope');
    assert.equal(reasonsById.get(unknownDateLostId.toString()), 'unknown_loss_date');

    // 3. Old saved markdown conversation (no structuredResponse) & new structured conversation both load cleanly
    const oldConvId = await persistConversationTurn({
      operatorId: opId,
      prompt: 'Old question',
      reply: '| A | B |\n|---|---|\n| 1 | 2 |',
      toolCalls: [],
      structuredLeads: [],
      model: 'openai/gpt-oss-120b',
    });
    createdConvIds.push(oldConvId);
    const oldConv = await getConversationById(oldConvId, opId);
    assert.equal(oldConv.messages[1].content.includes('| A | B |'), true);
    assert.equal(oldConv.messages[1].structuredResponse ?? null, null);

    const newConvId = await persistConversationTurn({
      operatorId: opId,
      prompt: 'Lost leads in May 2099',
      reply: 'Summary ready.',
      toolCalls: [{ name: 'present_lead_finding', ok: true }],
      structuredLeads: structured.leads,
      structuredResponse: structured,
      model: 'openai/gpt-oss-120b',
    });
    createdConvIds.push(newConvId);
    const newConv = await getConversationById(newConvId, opId);
    assert.equal(newConv.messages[1].structuredResponse.sampleSize, 3);

    // 4. Proposal creation writes ZERO follow-up docs before approval
    const followUpsBefore = await db.collection('followups').countDocuments({ leadId: activeLeadId });
    const prop = await createActionProposal({
      operatorId: opId,
      actionType: 'CREATE_FOLLOW_UP',
      payload: {
        leadId: activeLeadId.toString(),
        scheduledAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        communicationMethod: 'CALL',
        purpose: 'Follow up after review',
      },
    });
    createdProposalIds.push(prop.id);
    assert.equal(prop.status, 'pending');
    const followUpsAfter = await db.collection('followups').countDocuments({ leadId: activeLeadId });
    assert.equal(followUpsAfter, followUpsBefore);
  } finally {
    if (createdProposalIds.length > 0) {
      await db.collection('ai_action_proposals').deleteMany({
        _id: { $in: createdProposalIds.map((id) => new ObjectId(id)) },
      });
      await db.collection('ai_action_audit_records').deleteMany({
        proposalId: { $in: createdProposalIds },
      });
    }
    if (createdConvIds.length > 0) {
      await db.collection('ai_conversations').deleteMany({
        _id: { $in: createdConvIds.map((id) => new ObjectId(id)) },
      });
    }
    if (createdLeadIds.length > 0) {
      await db.collection('activities').deleteMany({ leadId: { $in: createdLeadIds } });
      await db.collection('leads').deleteMany({ _id: { $in: createdLeadIds } });
    }
    await disconnectDatabase();
  }
});
