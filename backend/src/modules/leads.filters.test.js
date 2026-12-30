const test = require('node:test');
const assert = require('node:assert/strict');
const { env } = require('../config/env');
const { connectTestDatabase, disconnectDatabase } = require('../test-helpers/db');
const {
  validateListLeadsQuery,
  getLeadCatalogOptions,
  listLeads,
} = require('./leads');
const { getDateRangeBoundsUtc } = require('../utils/timezone');

test('validateListLeadsQuery validates date range params', () => {
  const valid = validateListLeadsQuery({
    createdFrom: '2026-12-01',
    createdTo: '2026-12-09',
  });
  assert.equal(valid.errors, null);
  assert.equal(valid.data.createdFrom, '2026-12-01');
  assert.equal(valid.data.createdTo, '2026-12-09');

  const badFormat = validateListLeadsQuery({ createdFrom: '12/01/2026' });
  assert.ok(badFormat.errors?.some((e) => e.field === 'createdFrom'));

  const badCalendar = validateListLeadsQuery({ createdTo: '2026-02-30' });
  assert.ok(badCalendar.errors?.some((e) => e.field === 'createdTo'));

  const inverted = validateListLeadsQuery({
    createdFrom: '2026-12-10',
    createdTo: '2026-12-01',
  });
  assert.ok(inverted.errors?.some((e) => e.field === 'createdTo'));
});

test('getDateRangeBoundsUtc computes IST day boundaries', () => {
  const { startUtc, endExclusiveUtc } = getDateRangeBoundsUtc(
    '2026-12-09',
    '2026-12-09',
    'Asia/Kolkata'
  );
  assert.equal(startUtc.toISOString(), '2026-12-08T18:30:00.000Z');
  assert.equal(endExclusiveUtc.toISOString(), '2026-12-09T18:30:00.000Z');
});

test('listLeads individual filters, combined filters, empty results, and reset', async (t) => {
  const db = await connectTestDatabase();
  if (!db) {
    t.skip('MONGODB_TEST_URI not configured or unreachable');
    return;
  }

  try {
    const baseline = await listLeads({ limit: 50 });
    assert.ok(baseline.items.length >= 1, 'Expected existing leads in database');

    const sample = baseline.items[0];
    const options = await getLeadCatalogOptions();

    // 1. Search by name
    const nameToken = sample.student.fullName.split(' ')[0];
    const byName = await listLeads({ search: nameToken });
    assert.ok(
      byName.items.some((l) => l.id === sample.id),
      'Search by name should match sample lead'
    );

    // 2. Search by mobile number (partial digits)
    const digits = sample.student.mobile.replace(/\D/g, '');
    const partialDigits = digits.slice(-6);
    const byMobile = await listLeads({ search: partialDigits });
    assert.ok(
      byMobile.items.some((l) => l.id === sample.id),
      'Search by mobile should match sample lead'
    );

    // 3. Filter by course
    if (sample.course.courseId) {
      const byCourse = await listLeads({ courseId: sample.course.courseId });
      assert.ok(byCourse.items.length >= 1);
      assert.ok(
        byCourse.items.every((l) => l.course.courseId === sample.course.courseId)
      );
    }

    // 4. Filter by source
    if (sample.source.sourceId) {
      const bySource = await listLeads({ sourceId: sample.source.sourceId });
      assert.ok(bySource.items.length >= 1);
      assert.ok(
        bySource.items.every((l) => l.source.sourceId === sample.source.sourceId)
      );
    }

    // 5. Filter by status
    const byStatus = await listLeads({ status: sample.status });
    assert.ok(byStatus.items.length >= 1);
    assert.ok(byStatus.items.every((l) => l.status === sample.status));

    // 6. Filter by date range (createdAt day of sample lead in IST)
    const sampleDateIst = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
    }).format(new Date(sample.createdAt));
    const byDate = await listLeads({
      createdFrom: sampleDateIst,
      createdTo: sampleDateIst,
    });
    assert.ok(
      byDate.items.some((l) => l.id === sample.id),
      'Date range filter should include sample lead'
    );

    // 7. Combined filters
    const combined = await listLeads({
      search: nameToken,
      status: sample.status,
      courseId: sample.course.courseId,
      sourceId: sample.source.sourceId,
      createdFrom: sampleDateIst,
      createdTo: sampleDateIst,
    });
    assert.ok(
      combined.items.some((l) => l.id === sample.id),
      'Combined filters should match sample lead'
    );

    // 8. Empty results (future date range + unmatched search)
    const emptyByDate = await listLeads({
      createdFrom: '2099-01-01',
      createdTo: '2099-01-31',
    });
    assert.equal(emptyByDate.items.length, 0);
    assert.equal(emptyByDate.pagination.total, 0);

    const emptyBySearch = await listLeads({
      search: '__NO_SUCH_LEAD_99999__',
    });
    assert.equal(emptyBySearch.items.length, 0);

    // 9. Clearing filters returns full baseline
    const cleared = await listLeads({ limit: 50 });
    assert.equal(cleared.pagination.total, baseline.pagination.total);
    assert.ok(options.courses.length > 0 && options.sources.length > 0);
  } finally {
    await disconnectDatabase();
  }
});
