const express = require('express');
const { ObjectId } = require('mongodb');
const { getDb, runInTransaction } = require('../config/db');
const {
  FOLLOWUP_METHODS,
  FOLLOWUP_VIEWS,
  TERMINAL_LEAD_STATUSES,
  FOLLOWUP_STATUS,
  SYSTEM_ACTIVITY_TYPES,
} = require('../constants/domain');
const { requireAuth } = require('../middleware/requireAuth');
const {
  createHttpError,
  parseObjectId,
  escapeRegex,
  validateSearchParam,
  normalizeMobile,
} = require('../utils/http');
const { getBusinessTimezone, getDayBoundsUtc } = require('../utils/timezone');
const { appendActivity } = require('./activities');

// --- Validation ---

function parseIsoDate(rawValue) {
  if (typeof rawValue !== 'string' || !rawValue.trim()) {
    return null;
  }
  const date = new Date(rawValue);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return date;
}

function validateCreateFollowUp(body) {
  const input = body && typeof body === 'object' ? body : {};
  const errors = [];

  const leadId = typeof input.leadId === 'string' ? input.leadId.trim() : '';
  if (!ObjectId.isValid(leadId)) {
    errors.push({ field: 'leadId', message: 'Select a valid student lead' });
  }

  const scheduledAt = parseIsoDate(input.scheduledAt);
  if (!scheduledAt) {
    errors.push({
      field: 'scheduledAt',
      message: 'Enter a valid scheduled date and time',
    });
  }

  const communicationMethod =
    typeof input.communicationMethod === 'string'
      ? input.communicationMethod.trim().toUpperCase()
      : '';
  if (!FOLLOWUP_METHODS.includes(communicationMethod)) {
    errors.push({
      field: 'communicationMethod',
      message: `Method must be one of: ${FOLLOWUP_METHODS.join(', ')}`,
    });
  }

  const purpose = typeof input.purpose === 'string' ? input.purpose.trim() : '';
  if (!purpose) {
    errors.push({
      field: 'purpose',
      message: 'Follow-up purpose is required',
    });
  } else if (purpose.length > 500) {
    errors.push({
      field: 'purpose',
      message: 'Purpose must be 500 characters or fewer',
    });
  }

  if (errors.length > 0) {
    return { data: null, errors };
  }

  return {
    data: {
      leadId,
      scheduledAt,
      communicationMethod,
      purpose,
    },
    errors: null,
  };
}

function validateUpdateFollowUp(body) {
  const input = body && typeof body === 'object' ? body : {};
  const errors = [];
  const data = {};

  if (input.scheduledAt !== undefined) {
    const scheduledAt = parseIsoDate(input.scheduledAt);
    if (!scheduledAt) {
      errors.push({
        field: 'scheduledAt',
        message: 'Enter a valid scheduled date and time',
      });
    } else {
      data.scheduledAt = scheduledAt;
    }
  }

  if (input.communicationMethod !== undefined) {
    const method =
      typeof input.communicationMethod === 'string'
        ? input.communicationMethod.trim().toUpperCase()
        : '';
    if (!FOLLOWUP_METHODS.includes(method)) {
      errors.push({
        field: 'communicationMethod',
        message: `Method must be one of: ${FOLLOWUP_METHODS.join(', ')}`,
      });
    } else {
      data.communicationMethod = method;
    }
  }

  if (input.purpose !== undefined) {
    const purpose =
      typeof input.purpose === 'string' ? input.purpose.trim() : '';
    if (!purpose) {
      errors.push({
        field: 'purpose',
        message: 'Follow-up purpose cannot be empty',
      });
    } else if (purpose.length > 500) {
      errors.push({
        field: 'purpose',
        message: 'Purpose must be 500 characters or fewer',
      });
    } else {
      data.purpose = purpose;
    }
  }

  if (Object.keys(data).length === 0 && errors.length === 0) {
    errors.push({
      field: 'body',
      message: 'Provide at least one field to update',
    });
  }

  if (errors.length > 0) {
    return { data: null, errors };
  }

  return { data, errors: null };
}

function validateCompleteFollowUp(body) {
  const input = body && typeof body === 'object' ? body : {};
  const errors = [];

  const outcome = typeof input.outcome === 'string' ? input.outcome.trim() : '';
  if (!outcome) {
    errors.push({
      field: 'outcome',
      message: 'Completion outcome is required',
    });
  } else if (outcome.length > 500) {
    errors.push({
      field: 'outcome',
      message: 'Outcome must be 500 characters or fewer',
    });
  }

  const completionRemarks =
    typeof input.completionRemarks === 'string'
      ? input.completionRemarks.trim()
      : '';
  if (completionRemarks.length > 1000) {
    errors.push({
      field: 'completionRemarks',
      message: 'Completion remarks must be 1000 characters or fewer',
    });
  }

  if (errors.length > 0) {
    return { data: null, errors };
  }

  return {
    data: {
      outcome,
      completionRemarks: completionRemarks || null,
    },
    errors: null,
  };
}

function validateRescheduleFollowUp(body) {
  const input = body && typeof body === 'object' ? body : {};
  const errors = [];

  const scheduledAt = parseIsoDate(input.scheduledAt);
  if (!scheduledAt) {
    errors.push({
      field: 'scheduledAt',
      message: 'Enter a valid rescheduled date and time',
    });
  }

  let communicationMethod;
  if (input.communicationMethod !== undefined) {
    const method =
      typeof input.communicationMethod === 'string'
        ? input.communicationMethod.trim().toUpperCase()
        : '';
    if (!FOLLOWUP_METHODS.includes(method)) {
      errors.push({
        field: 'communicationMethod',
        message: `Method must be one of: ${FOLLOWUP_METHODS.join(', ')}`,
      });
    } else {
      communicationMethod = method;
    }
  }

  let purpose;
  if (input.purpose !== undefined) {
    const trimmed =
      typeof input.purpose === 'string' ? input.purpose.trim() : '';
    if (!trimmed) {
      errors.push({
        field: 'purpose',
        message: 'Purpose cannot be empty',
      });
    } else if (trimmed.length > 500) {
      errors.push({
        field: 'purpose',
        message: 'Purpose must be 500 characters or fewer',
      });
    } else {
      purpose = trimmed;
    }
  }

  const reason = typeof input.reason === 'string' ? input.reason.trim() : '';
  if (reason.length > 500) {
    errors.push({
      field: 'reason',
      message: 'Reschedule reason must be 500 characters or fewer',
    });
  }

  if (errors.length > 0) {
    return { data: null, errors };
  }

  return {
    data: {
      scheduledAt,
      communicationMethod,
      purpose,
      reason: reason || null,
    },
    errors: null,
  };
}

function validateCancelFollowUp(body) {
  const input = body && typeof body === 'object' ? body : {};
  const errors = [];

  const reason = typeof input.reason === 'string' ? input.reason.trim() : '';
  if (reason.length > 500) {
    errors.push({
      field: 'reason',
      message: 'Cancellation reason must be 500 characters or fewer',
    });
  }

  if (errors.length > 0) {
    return { data: null, errors };
  }

  return {
    data: { reason: reason || null },
    errors: null,
  };
}

function validateListFollowUpsQuery(query) {
  const input = query && typeof query === 'object' ? query : {};
  const errors = [];

  const rawView =
    typeof input.view === 'string' ? input.view.trim().toLowerCase() : 'today';
  const view = FOLLOWUP_VIEWS.includes(rawView) ? rawView : 'today';

  let method = null;
  if (typeof input.method === 'string' && input.method.trim()) {
    const upper = input.method.trim().toUpperCase();
    if (!FOLLOWUP_METHODS.includes(upper)) {
      errors.push({
        field: 'method',
        message: `Method filter must be one of: ${FOLLOWUP_METHODS.join(', ')}`,
      });
    } else {
      method = upper;
    }
  }

  let leadId = null;
  if (typeof input.leadId === 'string' && input.leadId.trim()) {
    if (!ObjectId.isValid(input.leadId.trim())) {
      errors.push({ field: 'leadId', message: 'Invalid leadId filter' });
    } else {
      leadId = input.leadId.trim();
    }
  }

  const search = validateSearchParam(input.search, errors, 'search');
  const pageRaw = Number(input.page ?? 1);
  const limitRaw = Number(input.limit ?? 20);
  const page = Number.isInteger(pageRaw) && pageRaw >= 1 ? pageRaw : 1;
  const limit =
    Number.isInteger(limitRaw) && limitRaw >= 1 && limitRaw <= 100
      ? limitRaw
      : 20;

  const allowedSorts = ['scheduledAt_asc', 'scheduledAt_desc', 'updatedAt_desc'];
  const rawSort = typeof input.sort === 'string' ? input.sort.trim() : '';
  const sort = allowedSorts.includes(rawSort) ? rawSort : null;

  if (errors.length > 0) {
    return { data: null, errors };
  }

  return {
    data: {
      view,
      method,
      leadId,
      search,
      page,
      limit,
      sort,
    },
    errors: null,
  };
}

// --- Service ---

function assertLeadEligibleForActiveFollowUp(lead) {
  if (!lead) {
    throw createHttpError(404, 'Lead not found');
  }
  if (lead.isArchived) {
    throw createHttpError(
      409,
      'Archived leads cannot have active follow-ups scheduled or updated'
    );
  }
  if (TERMINAL_LEAD_STATUSES.includes(lead.status)) {
    throw createHttpError(
      409,
      `Leads with status ${lead.status} cannot have active follow-ups scheduled or updated`
    );
  }
}

function serializeFollowUp(doc, leadMap, now = new Date()) {
  const leadKey = doc.leadId ? doc.leadId.toString() : '';
  const lead = leadMap.get(leadKey);
  const isOverdue =
    doc.status === FOLLOWUP_STATUS.PENDING && doc.scheduledAt < now;
  const displayStatus = isOverdue ? 'OVERDUE' : doc.status;

  return {
    id: doc._id.toString(),
    leadId: leadKey,
    lead: lead
      ? {
          id: lead._id.toString(),
          fullName: lead.student?.fullName || 'Unknown student',
          mobile: lead.student?.mobile || '',
          courseName: lead.course?.nameSnapshot || 'Unassigned course',
          status: lead.status,
          isArchived: Boolean(lead.isArchived),
        }
      : null,
    scheduledAt: doc.scheduledAt.toISOString(),
    communicationMethod: doc.communicationMethod,
    purpose: doc.purpose,
    status: doc.status,
    displayStatus,
    isOverdue,
    completedAt: doc.completedAt ? doc.completedAt.toISOString() : null,
    outcome: doc.outcome ?? null,
    completionRemarks: doc.completionRemarks ?? null,
    cancelledAt: doc.cancelledAt ? doc.cancelledAt.toISOString() : null,
    cancellationReason: doc.cancellationReason ?? null,
    rescheduledFrom: doc.rescheduledFrom
      ? doc.rescheduledFrom.toString()
      : null,
    rescheduledTo: doc.rescheduledTo ? doc.rescheduledTo.toString() : null,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

async function loadLeadMap(db, docs) {
  const leadIds = [
    ...new Set(
      docs
        .map((doc) => doc.leadId?.toString())
        .filter((id) => typeof id === 'string' && ObjectId.isValid(id))
    ),
  ].map((id) => new ObjectId(id));

  if (leadIds.length === 0) {
    return new Map();
  }

  const leads = await db
    .collection('leads')
    .find(
      { _id: { $in: leadIds } },
      {
        projection: {
          'student.fullName': 1,
          'student.mobile': 1,
          'course.nameSnapshot': 1,
          status: 1,
          isArchived: 1,
        },
      }
    )
    .toArray();

  return new Map(leads.map((lead) => [lead._id.toString(), lead]));
}

function buildViewFilter(view, now, todayBounds) {
  switch (view) {
    case 'overdue':
      return {
        status: FOLLOWUP_STATUS.PENDING,
        scheduledAt: { $lt: now },
      };
    case 'today':
      return {
        status: FOLLOWUP_STATUS.PENDING,
        scheduledAt: {
          $gte: todayBounds.startUtc,
          $lt: todayBounds.endUtc,
        },
      };
    case 'upcoming':
      return {
        status: FOLLOWUP_STATUS.PENDING,
        scheduledAt: { $gte: todayBounds.endUtc },
      };
    case 'completed':
      return { status: FOLLOWUP_STATUS.COMPLETED };
    case 'cancelled':
      return { status: FOLLOWUP_STATUS.CANCELLED };
    case 'all':
    default:
      return {};
  }
}

async function listFollowUps({
  view,
  method,
  leadId,
  search,
  page,
  limit,
  sort,
}) {
  const db = getDb();
  const now = new Date();
  const timezone = await getBusinessTimezone(db);
  const todayBounds = getDayBoundsUtc(now, timezone);

  const baseFilter = {};

  if (method) {
    baseFilter.communicationMethod = method;
  }

  if (leadId) {
    baseFilter.leadId = parseObjectId(leadId, 'leadId');
  } else {
    const archivedLeadIds = await db
      .collection('leads')
      .find({ isArchived: true }, { projection: { _id: 1 } })
      .map((doc) => doc._id)
      .toArray();

    if (archivedLeadIds.length > 0 && ['overdue', 'today', 'upcoming'].includes(view)) {
      baseFilter.leadId = { $nin: archivedLeadIds };
    }
  }

  if (search) {
    const safePattern = new RegExp(escapeRegex(search), 'i');
    const normalized = normalizeMobile(search);
    const orClauses = [
      { 'student.fullName': safePattern },
      { 'student.mobile': safePattern },
    ];
    if (normalized) {
      orClauses.push({
        'student.mobileNormalized': new RegExp(escapeRegex(normalized)),
      });
    }

    const matchedLeads = await db
      .collection('leads')
      .find({ $or: orClauses }, { projection: { _id: 1 } })
      .toArray();

    const matchedIds = matchedLeads.map((l) => l._id);
    if (baseFilter.leadId instanceof ObjectId) {
      const hasMatch = matchedIds.some((id) => id.equals(baseFilter.leadId));
      if (!hasMatch) {
        return {
          items: [],
          pagination: { page, limit, total: 0, totalPages: 1 },
          counts: { overdue: 0, today: 0, upcoming: 0, completed: 0, cancelled: 0 },
          timezone,
        };
      }
    } else {
      baseFilter.leadId = { $in: matchedIds };
    }
  }

  const viewFilter = {
    ...baseFilter,
    ...buildViewFilter(view, now, todayBounds),
  };

  let sortSpec = { scheduledAt: 1, _id: 1 };
  if (sort === 'scheduledAt_desc') {
    sortSpec = { scheduledAt: -1, _id: -1 };
  } else if (sort === 'updatedAt_desc') {
    sortSpec = { updatedAt: -1, _id: -1 };
  } else if (!sort && ['completed', 'cancelled', 'all'].includes(view)) {
    sortSpec = { scheduledAt: -1, _id: -1 };
  }

  const skip = (page - 1) * limit;

  const countBase = {};
  if (leadId) {
    countBase.leadId = parseObjectId(leadId, 'leadId');
  }

  const [docs, total, overdueCount, todayCount, upcomingCount, completedCount, cancelledCount] =
    await Promise.all([
      db
        .collection('followups')
        .find(viewFilter)
        .sort(sortSpec)
        .skip(skip)
        .limit(limit)
        .toArray(),
      db.collection('followups').countDocuments(viewFilter),
      db.collection('followups').countDocuments({
        ...countBase,
        ...buildViewFilter('overdue', now, todayBounds),
      }),
      db.collection('followups').countDocuments({
        ...countBase,
        ...buildViewFilter('today', now, todayBounds),
      }),
      db.collection('followups').countDocuments({
        ...countBase,
        ...buildViewFilter('upcoming', now, todayBounds),
      }),
      db.collection('followups').countDocuments({
        ...countBase,
        ...buildViewFilter('completed', now, todayBounds),
      }),
      db.collection('followups').countDocuments({
        ...countBase,
        ...buildViewFilter('cancelled', now, todayBounds),
      }),
    ]);

  const leadMap = await loadLeadMap(db, docs);

  return {
    items: docs.map((doc) => serializeFollowUp(doc, leadMap, now)),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
    counts: {
      overdue: overdueCount,
      today: todayCount,
      upcoming: upcomingCount,
      completed: completedCount,
      cancelled: cancelledCount,
    },
    timezone,
  };
}

async function getFollowUpById(id) {
  const db = getDb();
  const followUpObjectId = parseObjectId(id, 'followUpId');
  const doc = await db
    .collection('followups')
    .findOne({ _id: followUpObjectId });

  if (!doc) {
    throw createHttpError(404, 'Follow-up not found');
  }

  const leadMap = await loadLeadMap(db, [doc]);
  return serializeFollowUp(doc, leadMap, new Date());
}

async function createFollowUp({
  leadId,
  scheduledAt,
  communicationMethod,
  purpose,
  actorId,
}) {
  const leadObjectId = parseObjectId(leadId, 'leadId');

  const created = await runInTransaction(async ({ db, session }) => {
    const lead = await db
      .collection('leads')
      .findOne({ _id: leadObjectId }, { session });

    assertLeadEligibleForActiveFollowUp(lead);

    const now = new Date();
    const doc = {
      leadId: leadObjectId,
      scheduledAt,
      communicationMethod,
      purpose,
      status: FOLLOWUP_STATUS.PENDING,
      completedAt: null,
      outcome: null,
      completionRemarks: null,
      cancelledAt: null,
      cancellationReason: null,
      rescheduledFrom: null,
      rescheduledTo: null,
      createdAt: now,
      updatedAt: now,
    };

    const insertResult = await db
      .collection('followups')
      .insertOne(doc, { session });

    await appendActivity(
      db,
      {
        leadId: leadObjectId,
        type: SYSTEM_ACTIVITY_TYPES.FOLLOW_UP_SCHEDULED,
        communicationMethod,
        description: `Scheduled ${communicationMethod.toLowerCase()} follow-up: ${purpose}`,
        followUpId: insertResult.insertedId,
        newValue: {
          scheduledAt: scheduledAt.toISOString(),
          communicationMethod,
          purpose,
        },
        actorId,
        createdAt: now,
      },
      session
    );

    return { ...doc, _id: insertResult.insertedId };
  });

  const db = getDb();
  const leadMap = await loadLeadMap(db, [created]);
  return serializeFollowUp(created, leadMap, new Date());
}

async function updateFollowUp({ id, updates, actorId }) {
  const followUpObjectId = parseObjectId(id, 'followUpId');

  const updated = await runInTransaction(async ({ db, session }) => {
    const existing = await db
      .collection('followups')
      .findOne({ _id: followUpObjectId }, { session });

    if (!existing) {
      throw createHttpError(404, 'Follow-up not found');
    }

    if (existing.status !== FOLLOWUP_STATUS.PENDING) {
      throw createHttpError(
        409,
        `Cannot edit a follow-up with status ${existing.status}`
      );
    }

    const lead = await db
      .collection('leads')
      .findOne({ _id: existing.leadId }, { session });
    assertLeadEligibleForActiveFollowUp(lead);

    const now = new Date();
    const setFields = {
      updatedAt: now,
      ...(updates.scheduledAt ? { scheduledAt: updates.scheduledAt } : {}),
      ...(updates.communicationMethod
        ? { communicationMethod: updates.communicationMethod }
        : {}),
      ...(updates.purpose ? { purpose: updates.purpose } : {}),
    };

    const previousValue = {
      scheduledAt: existing.scheduledAt.toISOString(),
      communicationMethod: existing.communicationMethod,
      purpose: existing.purpose,
    };

    const nextValue = {
      scheduledAt: (updates.scheduledAt || existing.scheduledAt).toISOString(),
      communicationMethod:
        updates.communicationMethod || existing.communicationMethod,
      purpose: updates.purpose || existing.purpose,
    };

    await db
      .collection('followups')
      .updateOne({ _id: followUpObjectId }, { $set: setFields }, { session });

    await appendActivity(
      db,
      {
        leadId: existing.leadId,
        type: SYSTEM_ACTIVITY_TYPES.FOLLOW_UP_UPDATED,
        communicationMethod: nextValue.communicationMethod,
        description: `Updated follow-up details: ${nextValue.purpose}`,
        followUpId: followUpObjectId,
        previousValue,
        newValue: nextValue,
        actorId,
        createdAt: now,
      },
      session
    );

    return { ...existing, ...setFields };
  });

  const db = getDb();
  const leadMap = await loadLeadMap(db, [updated]);
  return serializeFollowUp(updated, leadMap, new Date());
}

async function completeFollowUp({ id, outcome, completionRemarks, actorId }) {
  const followUpObjectId = parseObjectId(id, 'followUpId');

  const completed = await runInTransaction(async ({ db, session }) => {
    const existing = await db
      .collection('followups')
      .findOne({ _id: followUpObjectId }, { session });

    if (!existing) {
      throw createHttpError(404, 'Follow-up not found');
    }

    if (existing.status !== FOLLOWUP_STATUS.PENDING) {
      throw createHttpError(
        409,
        `Cannot complete a follow-up with status ${existing.status}`
      );
    }

    const now = new Date();
    const setFields = {
      status: FOLLOWUP_STATUS.COMPLETED,
      completedAt: now,
      outcome,
      completionRemarks: completionRemarks || null,
      updatedAt: now,
    };

    await db
      .collection('followups')
      .updateOne({ _id: followUpObjectId }, { $set: setFields }, { session });

    await appendActivity(
      db,
      {
        leadId: existing.leadId,
        type: SYSTEM_ACTIVITY_TYPES.FOLLOW_UP_COMPLETED,
        communicationMethod: existing.communicationMethod,
        description: `Completed ${existing.communicationMethod.toLowerCase()} follow-up: ${outcome}`,
        followUpId: followUpObjectId,
        previousValue: { status: FOLLOWUP_STATUS.PENDING },
        newValue: {
          status: FOLLOWUP_STATUS.COMPLETED,
          outcome,
          completionRemarks: completionRemarks || null,
          completedAt: now.toISOString(),
        },
        actorId,
        createdAt: now,
      },
      session
    );

    return { ...existing, ...setFields };
  });

  const db = getDb();
  const leadMap = await loadLeadMap(db, [completed]);
  return serializeFollowUp(completed, leadMap, new Date());
}

async function cancelFollowUp({ id, reason, actorId }) {
  const followUpObjectId = parseObjectId(id, 'followUpId');

  const cancelled = await runInTransaction(async ({ db, session }) => {
    const existing = await db
      .collection('followups')
      .findOne({ _id: followUpObjectId }, { session });

    if (!existing) {
      throw createHttpError(404, 'Follow-up not found');
    }

    if (existing.status !== FOLLOWUP_STATUS.PENDING) {
      throw createHttpError(
        409,
        `Cannot cancel a follow-up with status ${existing.status}`
      );
    }

    const now = new Date();
    const setFields = {
      status: FOLLOWUP_STATUS.CANCELLED,
      cancelledAt: now,
      cancellationReason: reason || null,
      updatedAt: now,
    };

    await db
      .collection('followups')
      .updateOne({ _id: followUpObjectId }, { $set: setFields }, { session });

    await appendActivity(
      db,
      {
        leadId: existing.leadId,
        type: SYSTEM_ACTIVITY_TYPES.FOLLOW_UP_CANCELLED,
        communicationMethod: existing.communicationMethod,
        description: reason
          ? `Cancelled follow-up (${reason})`
          : 'Cancelled follow-up',
        followUpId: followUpObjectId,
        previousValue: {
          status: FOLLOWUP_STATUS.PENDING,
          scheduledAt: existing.scheduledAt.toISOString(),
        },
        newValue: {
          status: FOLLOWUP_STATUS.CANCELLED,
          reason: reason || null,
        },
        actorId,
        createdAt: now,
      },
      session
    );

    return { ...existing, ...setFields };
  });

  const db = getDb();
  const leadMap = await loadLeadMap(db, [cancelled]);
  return serializeFollowUp(cancelled, leadMap, new Date());
}

async function rescheduleFollowUp({
  id,
  scheduledAt,
  communicationMethod,
  purpose,
  reason,
  actorId,
}) {
  const followUpObjectId = parseObjectId(id, 'followUpId');

  const replacement = await runInTransaction(async ({ db, session }) => {
    const existing = await db
      .collection('followups')
      .findOne({ _id: followUpObjectId }, { session });

    if (!existing) {
      throw createHttpError(404, 'Follow-up not found');
    }

    if (existing.status !== FOLLOWUP_STATUS.PENDING) {
      throw createHttpError(
        409,
        `Cannot reschedule a follow-up with status ${existing.status}`
      );
    }

    const lead = await db
      .collection('leads')
      .findOne({ _id: existing.leadId }, { session });
    assertLeadEligibleForActiveFollowUp(lead);

    const now = new Date();
    const nextMethod = communicationMethod || existing.communicationMethod;
    const nextPurpose = purpose || existing.purpose;

    const replacementDoc = {
      leadId: existing.leadId,
      scheduledAt,
      communicationMethod: nextMethod,
      purpose: nextPurpose,
      status: FOLLOWUP_STATUS.PENDING,
      completedAt: null,
      outcome: null,
      completionRemarks: null,
      cancelledAt: null,
      cancellationReason: null,
      rescheduledFrom: existing._id,
      rescheduledTo: null,
      createdAt: now,
      updatedAt: now,
    };

    const insertResult = await db
      .collection('followups')
      .insertOne(replacementDoc, { session });

    const cancelReason = reason ? `Rescheduled: ${reason}` : 'Rescheduled';

    await db.collection('followups').updateOne(
      { _id: followUpObjectId },
      {
        $set: {
          status: FOLLOWUP_STATUS.CANCELLED,
          cancelledAt: now,
          cancellationReason: cancelReason,
          rescheduledTo: insertResult.insertedId,
          updatedAt: now,
        },
      },
      { session }
    );

    await appendActivity(
      db,
      {
        leadId: existing.leadId,
        type: SYSTEM_ACTIVITY_TYPES.FOLLOW_UP_RESCHEDULED,
        communicationMethod: nextMethod,
        description: reason
          ? `Rescheduled follow-up (${reason})`
          : 'Rescheduled follow-up',
        followUpId: insertResult.insertedId,
        previousValue: {
          followUpId: existing._id.toString(),
          scheduledAt: existing.scheduledAt.toISOString(),
          communicationMethod: existing.communicationMethod,
          purpose: existing.purpose,
        },
        newValue: {
          followUpId: insertResult.insertedId.toString(),
          scheduledAt: scheduledAt.toISOString(),
          communicationMethod: nextMethod,
          purpose: nextPurpose,
        },
        metadata: {
          previousFollowUpId: existing._id.toString(),
        },
        actorId,
        createdAt: now,
      },
      session
    );

    return { ...replacementDoc, _id: insertResult.insertedId };
  });

  const db = getDb();
  const leadMap = await loadLeadMap(db, [replacement]);
  return serializeFollowUp(replacement, leadMap, new Date());
}

// --- Routes ---

const router = express.Router();

router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const { data, errors } = validateListFollowUpsQuery(req.query);
    if (errors) {
      return res.status(400).json({
        success: false,
        message: 'Invalid follow-up query parameters',
        errors,
      });
    }

    const result = await listFollowUps(data);
    return res.status(200).json({
      success: true,
      message: 'Follow-ups fetched',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const followUp = await getFollowUpById(req.params.id);
    return res.status(200).json({
      success: true,
      message: 'Follow-up fetched',
      data: { followUp },
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const { data, errors } = validateCreateFollowUp(req.body);
    if (errors) {
      return res.status(400).json({
        success: false,
        message: 'Invalid follow-up input',
        errors,
      });
    }

    const followUp = await createFollowUp({
      ...data,
      actorId: req.operator.id,
    });

    return res.status(201).json({
      success: true,
      message: 'Follow-up scheduled',
      data: { followUp },
    });
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const { data, errors } = validateUpdateFollowUp(req.body);
    if (errors) {
      return res.status(400).json({
        success: false,
        message: 'Invalid follow-up update input',
        errors,
      });
    }

    const followUp = await updateFollowUp({
      id: req.params.id,
      updates: data,
      actorId: req.operator.id,
    });

    return res.status(200).json({
      success: true,
      message: 'Follow-up updated',
      data: { followUp },
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/complete', async (req, res, next) => {
  try {
    const { data, errors } = validateCompleteFollowUp(req.body);
    if (errors) {
      return res.status(400).json({
        success: false,
        message: 'Invalid follow-up completion input',
        errors,
      });
    }

    const followUp = await completeFollowUp({
      id: req.params.id,
      outcome: data.outcome,
      completionRemarks: data.completionRemarks,
      actorId: req.operator.id,
    });

    return res.status(200).json({
      success: true,
      message: 'Follow-up marked as completed',
      data: { followUp },
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/reschedule', async (req, res, next) => {
  try {
    const { data, errors } = validateRescheduleFollowUp(req.body);
    if (errors) {
      return res.status(400).json({
        success: false,
        message: 'Invalid follow-up reschedule input',
        errors,
      });
    }

    const followUp = await rescheduleFollowUp({
      id: req.params.id,
      ...data,
      actorId: req.operator.id,
    });

    return res.status(201).json({
      success: true,
      message: 'Follow-up rescheduled',
      data: { followUp },
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/cancel', async (req, res, next) => {
  try {
    const { data, errors } = validateCancelFollowUp(req.body);
    if (errors) {
      return res.status(400).json({
        success: false,
        message: 'Invalid follow-up cancellation input',
        errors,
      });
    }

    const followUp = await cancelFollowUp({
      id: req.params.id,
      reason: data.reason,
      actorId: req.operator.id,
    });

    return res.status(200).json({
      success: true,
      message: 'Follow-up cancelled',
      data: { followUp },
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = {
  router,
  validateCreateFollowUp,
  validateUpdateFollowUp,
  validateCompleteFollowUp,
  validateRescheduleFollowUp,
  validateCancelFollowUp,
  validateListFollowUpsQuery,
  listFollowUps,
  getFollowUpById,
  createFollowUp,
  updateFollowUp,
  completeFollowUp,
  cancelFollowUp,
  rescheduleFollowUp,
};
