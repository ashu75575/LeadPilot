const test = require('node:test');
const assert = require('node:assert/strict');
const { env } = require('../config/env');
const { connectTestDatabase, disconnectDatabase } = require('../test-helpers/db');
const {
  validateDashboardQuery,
  getDashboardSummary,
} = require('./dashboard');
const {
  getLeadCatalogOptions,
  createLead,
  changeLeadStatus,
  deleteLead,
} = require('./leads');
const { createFollowUp } = require('./followups');

test('validateDashboardQuery validates period values', () => {
  const def = validateDashboardQuery({});
  assert.equal(def.errors, null);
  assert.equal(def.data.period, '30d');

  for (const p of ['today', '7d', '30d', 'this_month', 'all']) {
    const res = validateDashboardQuery({ period: p });
    assert.equal(res.errors, null);
    assert.equal(res.data.period, p);
  }

  const bad = validateDashboardQuery({ period: '90d' });
  assert.ok(bad.errors?.some((e) => e.field === 'period'));
});

test('getDashboardSummary computes accurate figures and updates when leads/follow-ups change', async (t) => {
  const db = await connectTestDatabase();
  if (!db) {
    t.skip('MONGODB_TEST_URI not configured or unreachable');
    return;
  }

  let tempLeadId = null;
  try {
    const before = await getDashboardSummary({ period: '30d' });

    // Invariant checks on existing DB data
    const statusSum = Object.values(before.lifetime.byStatus).reduce(
      (a, b) => a + b,
      0
    );
    assert.equal(before.lifetime.totalActive, statusSum);
    assert.equal(
      before.followUps.pending,
      before.followUps.overdue +
        before.followUps.dueToday +
        before.followUps.upcoming
    );

    const sourceSum = before.periodSummary.sourceBreakdown.reduce(
      (a, s) => a + s.totalLeads,
      0
    );
    assert.equal(sourceSum, before.periodSummary.leadsCreated);

    const courseSum = before.periodSummary.courseBreakdown.reduce(
      (a, c) => a + c.totalLeads,
      0
    );
    assert.equal(courseSum, before.periodSummary.leadsCreated);

    // Create a temporary lead and upcoming follow-up, then verify dashboard updates
    const options = await getLeadCatalogOptions();
    const operator = await db.collection('users').findOne({ isActive: true });
    assert.ok(operator, 'Expected an active operator user');

    const created = await createLead(
      {
        fullName: 'Dashboard Test Lead',
        mobile: '9999988888',
        courseId: options.courses[0].id,
        sourceId: options.sources[0].id,
        priority: 'MEDIUM',
        confirmDuplicate: true,
        duplicateReason: 'Automated dashboard verification test',
      },
      operator._id.toString()
    );
    tempLeadId = created.id;

    const tomorrow = new Date(Date.now() + 36 * 60 * 60 * 1000);
    await createFollowUp(
      {
        leadId: tempLeadId,
        scheduledAt: tomorrow,
        communicationMethod: 'CALL',
        purpose: 'Dashboard verification call',
      },
      operator._id.toString()
    );

    const afterCreate = await getDashboardSummary({ period: '30d' });
    assert.equal(afterCreate.lifetime.totalActive, before.lifetime.totalActive + 1);
    assert.equal(
      afterCreate.lifetime.byStatus.NEW,
      before.lifetime.byStatus.NEW + 1
    );
    assert.equal(
      afterCreate.periodSummary.leadsCreated,
      before.periodSummary.leadsCreated + 1
    );
    assert.equal(afterCreate.followUps.pending, before.followUps.pending + 1);
    assert.equal(afterCreate.followUps.upcoming, before.followUps.upcoming + 1);

    // Convert the temporary lead (auto-cancels its pending follow-up per domain rules)
    await changeLeadStatus(
      tempLeadId,
      {
        status: 'CONVERTED',
        admission: {
          admissionDate: new Date(),
          enrolledCourseName: options.courses[0].name,
          finalFee: 50000,
        },
      },
      operator._id.toString()
    );

    const afterConvert = await getDashboardSummary({ period: '30d' });
    assert.equal(
      afterConvert.lifetime.byStatus.CONVERTED,
      before.lifetime.byStatus.CONVERTED + 1
    );
    assert.equal(afterConvert.followUps.pending, before.followUps.pending);
    assert.equal(
      afterConvert.periodSummary.admissions,
      before.periodSummary.admissions + 1
    );

    // Clean up temporary lead and verify counts return to baseline
    await deleteLead(tempLeadId);
    tempLeadId = null;

    const afterDelete = await getDashboardSummary({ period: '30d' });
    assert.equal(afterDelete.lifetime.totalActive, before.lifetime.totalActive);
    assert.equal(
      afterDelete.lifetime.byStatus.CONVERTED,
      before.lifetime.byStatus.CONVERTED
    );
  } finally {
    if (tempLeadId) {
      await deleteLead(tempLeadId).catch(() => {});
    }
    await disconnectDatabase();
  }
});
