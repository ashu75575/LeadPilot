const express = require('express');
const { ObjectId } = require('mongodb');
const { env } = require('../config/env');
const { getDb, runInTransaction } = require('../config/db');
const {
  LEAD_STATUS,
  LEAD_STATUS_LIST,
  TERMINAL_LEAD_STATUSES,
  PRIORITY_LEVELS,
  LEARNING_MODES,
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
const {
  getBusinessTimezone,
  getDateRangeBoundsUtc,
} = require('../utils/timezone');
const { appendActivity } = require('./activities');

// --- Validation ---

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function optionalTrimmedString(value, maxLength, field, errors) {
  if (value === undefined || value === null || value === '') {
    return null;
  }
  if (typeof value !== 'string') {
    errors.push({ field, message: `Invalid ${field}` });
    return null;
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  if (trimmed.length > maxLength) {
    errors.push({
      field,
      message: `${field} must be ${maxLength} characters or fewer`,
    });
  }
  return trimmed;
}

function validateMobileField(rawValue, field, required, errors) {
  if (rawValue === undefined || rawValue === null || rawValue === '') {
    if (required) {
      errors.push({ field, message: 'Mobile number is required' });
    }
    return { display: null, normalized: null };
  }
  if (typeof rawValue !== 'string') {
    errors.push({ field, message: 'Enter a valid mobile number' });
    return { display: null, normalized: null };
  }
  const display = rawValue.trim();
  const normalized = normalizeMobile(display);
  if (!display) {
    if (required) {
      errors.push({ field, message: 'Mobile number is required' });
    }
    return { display: null, normalized: null };
  }
  if (normalized.length < 10 || normalized.length > 15) {
    errors.push({
      field,
      message: 'Enter a valid mobile number (10–15 digits)',
    });
  }
  return { display, normalized };
}

function parseOptionalNonNegativeNumber(rawValue, field, errors) {
  if (rawValue === undefined || rawValue === null || rawValue === '') {
    return null;
  }
  const num = Number(rawValue);
  if (!Number.isFinite(num) || num < 0) {
    errors.push({
      field,
      message: `${field} must be a non-negative number`,
    });
    return null;
  }
  return num;
}

function validateLeadFields(input, { isUpdate = false } = {}) {
  const errors = [];
  const data = {};

  if (!isUpdate || input.fullName !== undefined) {
    const fullName =
      typeof input.fullName === 'string' ? input.fullName.trim() : '';
    if (!fullName) {
      errors.push({
        field: 'fullName',
        message: 'Student full name is required',
      });
    } else if (fullName.length > 120) {
      errors.push({
        field: 'fullName',
        message: 'Student full name must be 120 characters or fewer',
      });
    } else {
      data.fullName = fullName;
    }
  }

  if (!isUpdate || input.mobile !== undefined) {
    const mobile = validateMobileField(input.mobile, 'mobile', true, errors);
    if (mobile.display) {
      data.mobile = mobile.display;
      data.mobileNormalized = mobile.normalized;
    }
  }

  if (!isUpdate || input.courseId !== undefined) {
    const courseId =
      typeof input.courseId === 'string' ? input.courseId.trim() : '';
    if (!ObjectId.isValid(courseId)) {
      errors.push({
        field: 'courseId',
        message: 'Select a valid interested course',
      });
    } else {
      data.courseId = courseId;
    }
  }

  if (!isUpdate || input.sourceId !== undefined) {
    const sourceId =
      typeof input.sourceId === 'string' ? input.sourceId.trim() : '';
    if (!ObjectId.isValid(sourceId)) {
      errors.push({
        field: 'sourceId',
        message: 'Select a valid lead source',
      });
    } else {
      data.sourceId = sourceId;
    }
  }

  if (!isUpdate || input.alternateMobile !== undefined) {
    const alt = validateMobileField(
      input.alternateMobile,
      'alternateMobile',
      false,
      errors
    );
    data.alternateMobile = alt.display;
  }

  if (!isUpdate || input.email !== undefined) {
    const email = optionalTrimmedString(input.email, 160, 'email', errors);
    if (email && !EMAIL_REGEX.test(email)) {
      errors.push({ field: 'email', message: 'Enter a valid email address' });
    } else {
      data.email = email ? email.toLowerCase() : null;
    }
  }

  if (!isUpdate || input.location !== undefined) {
    data.location = optionalTrimmedString(
      input.location,
      120,
      'location',
      errors
    );
  }

  if (!isUpdate || input.educationLevel !== undefined) {
    data.educationLevel = optionalTrimmedString(
      input.educationLevel,
      120,
      'educationLevel',
      errors
    );
  }

  if (!isUpdate || input.guardianName !== undefined) {
    data.guardianName = optionalTrimmedString(
      input.guardianName,
      120,
      'guardianName',
      errors
    );
  }

  if (!isUpdate || input.guardianMobile !== undefined) {
    const guardianMob = validateMobileField(
      input.guardianMobile,
      'guardianMobile',
      false,
      errors
    );
    data.guardianMobile = guardianMob.display;
  }

  if (!isUpdate || input.learningMode !== undefined) {
    if (
      input.learningMode === undefined ||
      input.learningMode === null ||
      input.learningMode === ''
    ) {
      data.learningMode = null;
    } else {
      const mode =
        typeof input.learningMode === 'string'
          ? input.learningMode.trim().toUpperCase()
          : '';
      if (!LEARNING_MODES.includes(mode)) {
        errors.push({
          field: 'learningMode',
          message: `Learning mode must be one of: ${LEARNING_MODES.join(', ')}`,
        });
      } else {
        data.learningMode = mode;
      }
    }
  }

  if (!isUpdate || input.preferredBatch !== undefined) {
    data.preferredBatch = optionalTrimmedString(
      input.preferredBatch,
      100,
      'preferredBatch',
      errors
    );
  }

  if (!isUpdate || input.expectedBudget !== undefined) {
    data.expectedBudget = parseOptionalNonNegativeNumber(
      input.expectedBudget,
      'expectedBudget',
      errors
    );
  }

  if (!isUpdate || input.remarks !== undefined) {
    data.remarks = optionalTrimmedString(
      input.remarks,
      2000,
      'remarks',
      errors
    );
  }

  if (!isUpdate || input.priority !== undefined) {
    if (input.priority === undefined || input.priority === null || input.priority === '') {
      if (!isUpdate) data.priority = 'MEDIUM';
    } else {
      const priority =
        typeof input.priority === 'string'
          ? input.priority.trim().toUpperCase()
          : '';
      if (!PRIORITY_LEVELS.includes(priority)) {
        errors.push({
          field: 'priority',
          message: `Priority must be one of: ${PRIORITY_LEVELS.join(', ')}`,
        });
      } else {
        data.priority = priority;
      }
    }
  }

  return { data, errors };
}

function validateCreateLead(body) {
  const input = body && typeof body === 'object' ? body : {};
  const { data, errors } = validateLeadFields(input, { isUpdate: false });

  const confirmDuplicate = input.confirmDuplicate === true;
  const duplicateReason = optionalTrimmedString(
    input.duplicateReason,
    500,
    'duplicateReason',
    errors
  );

  if (confirmDuplicate && !duplicateReason) {
    errors.push({
      field: 'duplicateReason',
      message: 'Provide a reason for intentionally creating a duplicate lead',
    });
  }

  if (errors.length > 0) {
    return { data: null, errors };
  }

  return {
    data: {
      ...data,
      confirmDuplicate,
      duplicateReason,
    },
    errors: null,
  };
}

function validateUpdateLead(body) {
  const input = body && typeof body === 'object' ? body : {};
  if (input.status !== undefined) {
    return {
      data: null,
      errors: [
        {
          field: 'status',
          message: 'Use the lead status endpoint to change lead status',
        },
      ],
    };
  }

  const { data, errors } = validateLeadFields(input, { isUpdate: true });

  if (Object.keys(data).length === 0 && errors.length === 0) {
    errors.push({
      field: 'body',
      message: 'Provide at least one lead field to update',
    });
  }

  if (errors.length > 0) {
    return { data: null, errors };
  }

  return { data, errors: null };
}

function validateChangeLeadStatus(body) {
  const input = body && typeof body === 'object' ? body : {};
  const errors = [];

  const status =
    typeof input.status === 'string' ? input.status.trim().toUpperCase() : '';
  if (!LEAD_STATUS_LIST.includes(status)) {
    errors.push({
      field: 'status',
      message: `Status must be one of: ${LEAD_STATUS_LIST.join(', ')}`,
    });
  }

  const reopenReason = optionalTrimmedString(
    input.reopenReason,
    500,
    'reopenReason',
    errors
  );
  const note = optionalTrimmedString(input.note, 500, 'note', errors);

  let admission = null;
  if (status === 'CONVERTED') {
    const admissionDateRaw = input.admissionDate;
    const admissionDate =
      typeof admissionDateRaw === 'string' && admissionDateRaw.trim()
        ? new Date(admissionDateRaw)
        : null;
    if (!admissionDate || Number.isNaN(admissionDate.getTime())) {
      errors.push({
        field: 'admissionDate',
        message: 'Admission date is required to convert a lead',
      });
    }

    const enrolledCourseName =
      typeof input.enrolledCourseName === 'string'
        ? input.enrolledCourseName.trim()
        : '';
    if (!enrolledCourseName) {
      errors.push({
        field: 'enrolledCourseName',
        message: 'Enrolled course is required to convert a lead',
      });
    } else if (enrolledCourseName.length > 160) {
      errors.push({
        field: 'enrolledCourseName',
        message: 'Enrolled course must be 160 characters or fewer',
      });
    }

    const finalFee = parseOptionalNonNegativeNumber(
      input.finalFee,
      'finalFee',
      errors
    );

    if (admissionDate && !Number.isNaN(admissionDate.getTime()) && enrolledCourseName) {
      admission = {
        admissionDate,
        enrolledCourseName,
        finalFee,
      };
    }
  }

  let loss = null;
  if (status === 'LOST') {
    const reason =
      typeof input.lossReason === 'string' ? input.lossReason.trim() : '';
    if (!reason) {
      errors.push({
        field: 'lossReason',
        message: 'Loss reason is required when marking a lead as lost',
      });
    } else if (reason.length > 500) {
      errors.push({
        field: 'lossReason',
        message: 'Loss reason must be 500 characters or fewer',
      });
    }

    const remarks = optionalTrimmedString(
      input.lossRemarks,
      1000,
      'lossRemarks',
      errors
    );

    if (reason) {
      loss = { reason, remarks };
    }
  }

  if (errors.length > 0) {
    return { data: null, errors };
  }

  return {
    data: {
      status,
      reopenReason,
      note,
      admission,
      loss,
    },
    errors: null,
  };
}

function parseDateQueryParam(rawValue, field, errors) {
  if (typeof rawValue !== 'string' || !rawValue.trim()) {
    return null;
  }
  const value = rawValue.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    errors.push({ field, message: `Invalid ${field} date (expected YYYY-MM-DD)` });
    return null;
  }
  const [year, month, day] = value.split('-').map(Number);
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() + 1 !== month ||
    check.getUTCDate() !== day
  ) {
    errors.push({ field, message: `Invalid ${field} calendar date` });
    return null;
  }
  return value;
}

function validateListLeadsQuery(query) {
  const input = query && typeof query === 'object' ? query : {};
  const errors = [];

  const search = validateSearchParam(input.search, errors, 'search');

  let status = null;
  if (typeof input.status === 'string' && input.status.trim()) {
    const upper = input.status.trim().toUpperCase();
    if (!LEAD_STATUS_LIST.includes(upper)) {
      errors.push({ field: 'status', message: 'Invalid status filter' });
    } else {
      status = upper;
    }
  }

  let priority = null;
  if (typeof input.priority === 'string' && input.priority.trim()) {
    const upper = input.priority.trim().toUpperCase();
    if (!PRIORITY_LEVELS.includes(upper)) {
      errors.push({ field: 'priority', message: 'Invalid priority filter' });
    } else {
      priority = upper;
    }
  }

  let learningMode = null;
  if (typeof input.learningMode === 'string' && input.learningMode.trim()) {
    const upper = input.learningMode.trim().toUpperCase();
    if (!LEARNING_MODES.includes(upper)) {
      errors.push({
        field: 'learningMode',
        message: 'Invalid learning mode filter',
      });
    } else {
      learningMode = upper;
    }
  }

  let courseId = null;
  if (typeof input.courseId === 'string' && input.courseId.trim()) {
    if (!ObjectId.isValid(input.courseId.trim())) {
      errors.push({ field: 'courseId', message: 'Invalid courseId filter' });
    } else {
      courseId = input.courseId.trim();
    }
  }

  let sourceId = null;
  if (typeof input.sourceId === 'string' && input.sourceId.trim()) {
    if (!ObjectId.isValid(input.sourceId.trim())) {
      errors.push({ field: 'sourceId', message: 'Invalid sourceId filter' });
    } else {
      sourceId = input.sourceId.trim();
    }
  }

  const archivedParam =
    typeof input.archived === 'string'
      ? input.archived.trim().toLowerCase()
      : null;
  let archiveScope = 'active';
  if (archivedParam === 'archived' || archivedParam === 'all') {
    archiveScope = archivedParam;
  } else if (input.includeArchived === 'true') {
    archiveScope = 'all';
  }

  const eligibleOnly = input.eligibleOnly === 'true';

  const createdFrom = parseDateQueryParam(input.createdFrom, 'createdFrom', errors);
  const createdTo = parseDateQueryParam(input.createdTo, 'createdTo', errors);
  if (createdFrom && createdTo && createdFrom > createdTo) {
    errors.push({
      field: 'createdTo',
      message: 'End date must be on or after start date',
    });
  }

  const allowedSorts = [
    'createdAt_desc',
    'createdAt_asc',
    'updatedAt_desc',
    'name_asc',
  ];
  const sort = allowedSorts.includes(input.sort)
    ? input.sort
    : 'createdAt_desc';

  const pageRaw = Number(input.page ?? 1);
  const limitRaw = Number(input.limit ?? 20);
  const page = Number.isInteger(pageRaw) && pageRaw >= 1 ? pageRaw : 1;
  const limit =
    Number.isInteger(limitRaw) && limitRaw >= 1 && limitRaw <= 100
      ? limitRaw
      : 20;

  if (errors.length > 0) {
    return { data: null, errors };
  }

  return {
    data: {
      search,
      status,
      priority,
      learningMode,
      courseId,
      sourceId,
      archiveScope,
      eligibleOnly,
      createdFrom,
      createdTo,
      sort,
      page,
      limit,
    },
    errors: null,
  };
}

// --- Service ---

const DEFAULT_COURSES = [
  {
    name: 'JEE Main & Advanced Integrated',
    slug: 'jee-main-advanced-integrated',
    description: 'Two-year comprehensive engineering entrance preparation',
    duration: { value: 24, unit: 'MONTHS' },
    fee: { amount: 145000, currency: 'INR' },
    isActive: true,
  },
  {
    name: 'NEET UG Target Batch',
    slug: 'neet-ug-target-batch',
    description: 'Medical entrance coaching with regular test series',
    duration: { value: 12, unit: 'MONTHS' },
    fee: { amount: 115000, currency: 'INR' },
    isActive: true,
  },
  {
    name: 'Foundation Class 10',
    slug: 'foundation-class-10',
    description: 'Board + Olympiad & competitive foundation program',
    duration: { value: 12, unit: 'MONTHS' },
    fee: { amount: 65000, currency: 'INR' },
    isActive: true,
  },
  {
    name: 'CUET UG Preparation',
    slug: 'cuet-ug-preparation',
    description: 'Domain, language, and general test preparation',
    duration: { value: 6, unit: 'MONTHS' },
    fee: { amount: 42000, currency: 'INR' },
    isActive: true,
  },
];

const DEFAULT_SOURCES = [
  {
    name: 'Website Enquiry',
    slug: 'website-enquiry',
    description: 'Inbound enquiry submitted through institute website',
    isActive: true,
  },
  {
    name: 'Walk-in Counselling',
    slug: 'walk-in-counselling',
    description: 'Direct campus visit enquiry',
    isActive: true,
  },
  {
    name: 'Referral',
    slug: 'referral',
    description: 'Referred by current student or alumni',
    isActive: true,
  },
  {
    name: 'Phone Enquiry',
    slug: 'phone-enquiry',
    description: 'Direct phone call to institute desk',
    isActive: true,
  },
  {
    name: 'Social Media',
    slug: 'social-media',
    description: 'Enquiry from social media campaigns',
    isActive: true,
  },
];

async function ensureDefaultCatalog(db) {
  const now = new Date();
  const [courseCount, sourceCount] = await Promise.all([
    db.collection('courses').countDocuments({}),
    db.collection('leadsources').countDocuments({}),
  ]);

  if (courseCount === 0) {
    await db.collection('courses').insertMany(
      DEFAULT_COURSES.map((c) => ({ ...c, createdAt: now, updatedAt: now }))
    );
  }
  if (sourceCount === 0) {
    await db.collection('leadsources').insertMany(
      DEFAULT_SOURCES.map((s) => ({ ...s, createdAt: now, updatedAt: now }))
    );
  }
}

async function getLeadCatalogOptions() {
  const db = getDb();
  await ensureDefaultCatalog(db);

  const [courses, sources] = await Promise.all([
    db
      .collection('courses')
      .find({ isActive: true })
      .sort({ name: 1 })
      .toArray(),
    db
      .collection('leadsources')
      .find({ isActive: true })
      .sort({ name: 1 })
      .toArray(),
  ]);

  return {
    courses: courses.map((c) => ({
      id: c._id.toString(),
      name: c.name,
      slug: c.slug,
      fee: c.fee ?? null,
    })),
    sources: sources.map((s) => ({
      id: s._id.toString(),
      name: s.name,
      slug: s.slug,
    })),
  };
}

function serializeLead(doc, nextFollowUp = null) {
  return {
    id: doc._id.toString(),
    student: {
      fullName: doc.student?.fullName || 'Unknown student',
      mobile: doc.student?.mobile || '',
      alternateMobile: doc.student?.alternateMobile || null,
      email: doc.student?.email || null,
      location: doc.student?.location || null,
      educationLevel: doc.student?.educationLevel || null,
      guardian: {
        name: doc.student?.guardian?.name || null,
        mobile: doc.student?.guardian?.mobile || null,
      },
    },
    course: {
      courseId: doc.course?.courseId ? doc.course.courseId.toString() : null,
      nameSnapshot: doc.course?.nameSnapshot || 'Unassigned course',
    },
    source: {
      sourceId: doc.source?.sourceId ? doc.source.sourceId.toString() : null,
      nameSnapshot: doc.source?.nameSnapshot || 'Unknown source',
    },
    learningPreference: {
      mode: doc.learningPreference?.mode || null,
      preferredBatch: doc.learningPreference?.preferredBatch || null,
    },
    expectedBudget:
      typeof doc.expectedBudget === 'number' ? doc.expectedBudget : null,
    remarks: doc.remarks || null,
    status: doc.status,
    priority: doc.priority || 'MEDIUM',
    admission: doc.admission
      ? {
          admissionDate: doc.admission.admissionDate
            ? new Date(doc.admission.admissionDate).toISOString()
            : null,
          enrolledCourseName: doc.admission.enrolledCourseName || null,
          finalFee:
            typeof doc.admission.finalFee === 'number'
              ? doc.admission.finalFee
              : null,
        }
      : null,
    loss: doc.loss
      ? {
          reason: doc.loss.reason || null,
          remarks: doc.loss.remarks || null,
        }
      : null,
    convertedAt: doc.convertedAt ? doc.convertedAt.toISOString() : null,
    lostAt: doc.lostAt ? doc.lostAt.toISOString() : null,
    lastContactedAt: doc.lastContactedAt
      ? doc.lastContactedAt.toISOString()
      : null,
    isArchived: Boolean(doc.isArchived),
    archivedAt: doc.archivedAt ? doc.archivedAt.toISOString() : null,
    isEligibleForFollowUp:
      !doc.isArchived && !TERMINAL_LEAD_STATUSES.includes(doc.status),
    nextFollowUp,
    createdAt: doc.createdAt ? doc.createdAt.toISOString() : null,
    updatedAt: doc.updatedAt ? doc.updatedAt.toISOString() : null,
  };
}

async function findDuplicateLeads(rawMobile, excludeLeadId = null) {
  const db = getDb();
  const normalized = normalizeMobile(rawMobile);
  if (!normalized || normalized.length < 10) {
    return [];
  }

  const filter = { 'student.mobileNormalized': normalized };
  if (excludeLeadId && ObjectId.isValid(excludeLeadId)) {
    filter._id = { $ne: new ObjectId(excludeLeadId) };
  }

  const matches = await db
    .collection('leads')
    .find(filter)
    .sort({ createdAt: -1 })
    .limit(10)
    .toArray();

  return matches.map((doc) => ({
    id: doc._id.toString(),
    fullName: doc.student?.fullName || 'Unknown student',
    mobile: doc.student?.mobile || '',
    courseName: doc.course?.nameSnapshot || 'Unassigned course',
    status: doc.status,
    isArchived: Boolean(doc.isArchived),
    createdAt: doc.createdAt ? doc.createdAt.toISOString() : null,
  }));
}

async function listLeads({
  search = '',
  status = null,
  priority = null,
  learningMode = null,
  courseId = null,
  sourceId = null,
  archiveScope = 'active',
  eligibleOnly = false,
  createdFrom = null,
  createdTo = null,
  lostFrom = null,
  lostTo = null,
  sort = 'createdAt_desc',
  page = 1,
  limit = 20,
}) {
  const db = getDb();
  const filter = {};

  if (eligibleOnly) {
    filter.isArchived = { $ne: true };
    filter.status = { $nin: TERMINAL_LEAD_STATUSES };
  } else {
    if (archiveScope === 'active') {
      filter.isArchived = { $ne: true };
    } else if (archiveScope === 'archived') {
      filter.isArchived = true;
    }
    if (status) {
      filter.status = status;
    }
  }

  if (priority) {
    filter.priority = priority;
  }
  if (learningMode) {
    filter['learningPreference.mode'] = learningMode;
  }
  if (courseId) {
    filter['course.courseId'] = parseObjectId(courseId, 'courseId');
  }
  if (sourceId) {
    filter['source.sourceId'] = parseObjectId(sourceId, 'sourceId');
  }
  if (createdFrom || createdTo || lostFrom || lostTo) {
    const timezone = await getBusinessTimezone(db);
    if (createdFrom || createdTo) {
      const { startUtc, endExclusiveUtc } = getDateRangeBoundsUtc(
        createdFrom,
        createdTo,
        timezone
      );
      filter.createdAt = {};
      if (startUtc) filter.createdAt.$gte = startUtc;
      if (endExclusiveUtc) filter.createdAt.$lt = endExclusiveUtc;
    }
    if (lostFrom || lostTo) {
      const { startUtc, endExclusiveUtc } = getDateRangeBoundsUtc(
        lostFrom,
        lostTo,
        timezone
      );
      filter.lostAt = {};
      if (startUtc) filter.lostAt.$gte = startUtc;
      if (endExclusiveUtc) filter.lostAt.$lt = endExclusiveUtc;
    }
  }

  const trimmed = typeof search === 'string' ? search.trim() : '';
  if (trimmed) {
    const safePattern = new RegExp(escapeRegex(trimmed), 'i');
    const normalized = normalizeMobile(trimmed);
    const orClauses = [
      { 'student.fullName': safePattern },
      { 'student.mobile': safePattern },
      { 'student.email': safePattern },
    ];
    if (normalized) {
      orClauses.push({
        'student.mobileNormalized': new RegExp(escapeRegex(normalized)),
      });
    }
    filter.$or = orClauses;
  }

  let sortSpec = { createdAt: -1, _id: -1 };
  if (sort === 'createdAt_asc') {
    sortSpec = { createdAt: 1, _id: 1 };
  } else if (sort === 'updatedAt_desc') {
    sortSpec = { updatedAt: -1, _id: -1 };
  } else if (sort === 'name_asc') {
    sortSpec = { 'student.fullName': 1, _id: 1 };
  }

  const skip = (page - 1) * limit;
  const [docs, total] = await Promise.all([
    db
      .collection('leads')
      .find(filter)
      .sort(sortSpec)
      .skip(skip)
      .limit(limit)
      .toArray(),
    db.collection('leads').countDocuments(filter),
  ]);

  const leadIds = docs.map((d) => d._id);
  const nextFollowUpMap = new Map();

  if (leadIds.length > 0) {
    const now = new Date();
    const pendingFollowUps = await db
      .collection('followups')
      .find({
        leadId: { $in: leadIds },
        status: FOLLOWUP_STATUS.PENDING,
      })
      .sort({ scheduledAt: 1 })
      .toArray();

    for (const fu of pendingFollowUps) {
      const key = fu.leadId.toString();
      if (!nextFollowUpMap.has(key)) {
        const isOverdue = fu.scheduledAt < now;
        nextFollowUpMap.set(key, {
          id: fu._id.toString(),
          scheduledAt: fu.scheduledAt.toISOString(),
          communicationMethod: fu.communicationMethod,
          purpose: fu.purpose,
          displayStatus: isOverdue ? 'OVERDUE' : 'PENDING',
          isOverdue,
        });
      }
    }
  }

  return {
    items: docs.map((doc) =>
      serializeLead(doc, nextFollowUpMap.get(doc._id.toString()) ?? null)
    ),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

async function getLeadById(leadId) {
  const db = getDb();
  const leadObjectId = parseObjectId(leadId, 'leadId');

  const lead = await db.collection('leads').findOne({ _id: leadObjectId });
  if (!lead) {
    throw createHttpError(404, 'Lead not found');
  }

  const now = new Date();
  const nextFollowUpDoc = await db.collection('followups').findOne(
    {
      leadId: leadObjectId,
      status: FOLLOWUP_STATUS.PENDING,
    },
    { sort: { scheduledAt: 1 } }
  );

  const nextFollowUp = nextFollowUpDoc
    ? {
        id: nextFollowUpDoc._id.toString(),
        scheduledAt: nextFollowUpDoc.scheduledAt.toISOString(),
        communicationMethod: nextFollowUpDoc.communicationMethod,
        purpose: nextFollowUpDoc.purpose,
        displayStatus:
          nextFollowUpDoc.scheduledAt < now ? 'OVERDUE' : 'PENDING',
        isOverdue: nextFollowUpDoc.scheduledAt < now,
      }
    : null;

  return serializeLead(lead, nextFollowUp);
}

async function createLead(data, actorId) {
  const db = getDb();
  await ensureDefaultCatalog(db);

  const courseObjectId = parseObjectId(data.courseId, 'courseId');
  const sourceObjectId = parseObjectId(data.sourceId, 'sourceId');

  const [course, source, duplicates] = await Promise.all([
    db.collection('courses').findOne({ _id: courseObjectId, isActive: true }),
    db
      .collection('leadsources')
      .findOne({ _id: sourceObjectId, isActive: true }),
    findDuplicateLeads(data.mobile),
  ]);

  if (!course) {
    throw createHttpError(400, 'Selected course is invalid or inactive', [
      { field: 'courseId', message: 'Select an active course' },
    ]);
  }
  if (!source) {
    throw createHttpError(400, 'Selected lead source is invalid or inactive', [
      { field: 'sourceId', message: 'Select an active lead source' },
    ]);
  }

  if (duplicates.length > 0 && !data.confirmDuplicate) {
    throw createHttpError(
      409,
      'A lead with this mobile number already exists. Confirm duplicate creation with a reason to proceed.',
      duplicates.map((d) => ({
        field: 'mobile',
        message: `Existing lead: ${d.fullName} (${d.status}${
          d.isArchived ? ', Archived' : ''
        })`,
      }))
    );
  }

  const created = await runInTransaction(async ({ db: txDb, session }) => {
    const now = new Date();
    const doc = {
      student: {
        fullName: data.fullName,
        mobile: data.mobile,
        mobileNormalized: data.mobileNormalized,
        alternateMobile: data.alternateMobile ?? null,
        email: data.email ?? null,
        location: data.location ?? null,
        educationLevel: data.educationLevel ?? null,
        guardian: {
          name: data.guardianName ?? null,
          mobile: data.guardianMobile ?? null,
        },
      },
      course: {
        courseId: course._id,
        nameSnapshot: course.name,
      },
      source: {
        sourceId: source._id,
        nameSnapshot: source.name,
      },
      learningPreference: {
        mode: data.learningMode ?? null,
        preferredBatch: data.preferredBatch ?? null,
      },
      expectedBudget: data.expectedBudget ?? null,
      remarks: data.remarks ?? null,
      status: LEAD_STATUS.NEW,
      priority: data.priority || 'MEDIUM',
      admission: null,
      loss: null,
      convertedAt: null,
      lostAt: null,
      lastContactedAt: null,
      isArchived: false,
      archivedAt: null,
      createdAt: now,
      updatedAt: now,
    };

    const result = await txDb.collection('leads').insertOne(doc, { session });

    await appendActivity(
      txDb,
      {
        leadId: result.insertedId,
        type: SYSTEM_ACTIVITY_TYPES.LEAD_CREATED,
        description: `Lead created for ${course.name} (${source.name})`,
        newValue: {
          status: LEAD_STATUS.NEW,
          priority: doc.priority,
          course: course.name,
          source: source.name,
        },
        metadata: data.confirmDuplicate
          ? {
              duplicateConfirmed: true,
              duplicateReason: data.duplicateReason,
            }
          : null,
        actorId,
        createdAt: now,
      },
      session
    );

    return { ...doc, _id: result.insertedId };
  });

  return serializeLead(created);
}

async function updateLead(leadId, updates, actorId) {
  const leadObjectId = parseObjectId(leadId, 'leadId');

  const updated = await runInTransaction(async ({ db, session }) => {
    const existing = await db
      .collection('leads')
      .findOne({ _id: leadObjectId }, { session });

    if (!existing) {
      throw createHttpError(404, 'Lead not found');
    }

    if (existing.isArchived) {
      throw createHttpError(
        409,
        'Archived leads must be restored before editing'
      );
    }

    const setFields = {};
    const prevChanges = {};
    const nextChanges = {};

    const track = (key, prevVal, nextVal, dbPath) => {
      const normalizedPrev = prevVal ?? null;
      const normalizedNext = nextVal ?? null;
      if (normalizedPrev !== normalizedNext) {
        prevChanges[key] = normalizedPrev;
        nextChanges[key] = normalizedNext;
      }
      setFields[dbPath] = normalizedNext;
    };

    if (updates.fullName !== undefined) {
      track(
        'fullName',
        existing.student?.fullName,
        updates.fullName,
        'student.fullName'
      );
    }
    if (updates.mobile !== undefined) {
      track('mobile', existing.student?.mobile, updates.mobile, 'student.mobile');
      setFields['student.mobileNormalized'] = updates.mobileNormalized;
    }
    if (updates.alternateMobile !== undefined) {
      track(
        'alternateMobile',
        existing.student?.alternateMobile,
        updates.alternateMobile,
        'student.alternateMobile'
      );
    }
    if (updates.email !== undefined) {
      track('email', existing.student?.email, updates.email, 'student.email');
    }
    if (updates.location !== undefined) {
      track(
        'location',
        existing.student?.location,
        updates.location,
        'student.location'
      );
    }
    if (updates.educationLevel !== undefined) {
      track(
        'educationLevel',
        existing.student?.educationLevel,
        updates.educationLevel,
        'student.educationLevel'
      );
    }
    if (updates.guardianName !== undefined) {
      track(
        'guardianName',
        existing.student?.guardian?.name,
        updates.guardianName,
        'student.guardian.name'
      );
    }
    if (updates.guardianMobile !== undefined) {
      track(
        'guardianMobile',
        existing.student?.guardian?.mobile,
        updates.guardianMobile,
        'student.guardian.mobile'
      );
    }
    if (updates.learningMode !== undefined) {
      track(
        'learningMode',
        existing.learningPreference?.mode,
        updates.learningMode,
        'learningPreference.mode'
      );
    }
    if (updates.preferredBatch !== undefined) {
      track(
        'preferredBatch',
        existing.learningPreference?.preferredBatch,
        updates.preferredBatch,
        'learningPreference.preferredBatch'
      );
    }
    if (updates.expectedBudget !== undefined) {
      track(
        'expectedBudget',
        existing.expectedBudget,
        updates.expectedBudget,
        'expectedBudget'
      );
    }
    if (updates.remarks !== undefined) {
      track('remarks', existing.remarks, updates.remarks, 'remarks');
    }
    if (updates.priority !== undefined) {
      track('priority', existing.priority, updates.priority, 'priority');
    }

    if (
      updates.courseId !== undefined &&
      updates.courseId !== existing.course?.courseId?.toString()
    ) {
      const courseObjectId = parseObjectId(updates.courseId, 'courseId');
      const course = await db
        .collection('courses')
        .findOne({ _id: courseObjectId, isActive: true }, { session });
      if (!course) {
        throw createHttpError(400, 'Selected course is invalid or inactive', [
          { field: 'courseId', message: 'Select an active course' },
        ]);
      }
      prevChanges.course = existing.course?.nameSnapshot || null;
      nextChanges.course = course.name;
      setFields.course = { courseId: course._id, nameSnapshot: course.name };
    }

    if (
      updates.sourceId !== undefined &&
      updates.sourceId !== existing.source?.sourceId?.toString()
    ) {
      const sourceObjectId = parseObjectId(updates.sourceId, 'sourceId');
      const source = await db
        .collection('leadsources')
        .findOne({ _id: sourceObjectId, isActive: true }, { session });
      if (!source) {
        throw createHttpError(
          400,
          'Selected lead source is invalid or inactive',
          [{ field: 'sourceId', message: 'Select an active lead source' }]
        );
      }
      prevChanges.source = existing.source?.nameSnapshot || null;
      nextChanges.source = source.name;
      setFields.source = { sourceId: source._id, nameSnapshot: source.name };
    }

    const changedKeys = Object.keys(nextChanges);
    if (changedKeys.length === 0) {
      return existing;
    }

    const now = new Date();
    setFields.updatedAt = now;

    await db
      .collection('leads')
      .updateOne({ _id: leadObjectId }, { $set: setFields }, { session });

    const isPriorityOnly =
      changedKeys.length === 1 && changedKeys[0] === 'priority';

    await appendActivity(
      db,
      {
        leadId: leadObjectId,
        type: isPriorityOnly
          ? SYSTEM_ACTIVITY_TYPES.LEAD_PRIORITY_CHANGED
          : SYSTEM_ACTIVITY_TYPES.LEAD_UPDATED,
        description: isPriorityOnly
          ? `Changed priority from ${prevChanges.priority} to ${nextChanges.priority}`
          : `Updated lead details (${changedKeys.join(', ')})`,
        previousValue: prevChanges,
        newValue: nextChanges,
        actorId,
        createdAt: now,
      },
      session
    );

    return await db
      .collection('leads')
      .findOne({ _id: leadObjectId }, { session });
  });

  return getLeadById(updated._id.toString());
}

async function changeLeadStatus(leadId, payload, actorId) {
  const leadObjectId = parseObjectId(leadId, 'leadId');

  await runInTransaction(async ({ db, session }) => {
    const existing = await db
      .collection('leads')
      .findOne({ _id: leadObjectId }, { session });

    if (!existing) {
      throw createHttpError(404, 'Lead not found');
    }

    if (existing.isArchived) {
      throw createHttpError(
        409,
        'Archived leads must be restored before changing status'
      );
    }

    const previousStatus = existing.status;
    const nextStatus = payload.status;

    if (previousStatus === nextStatus) {
      throw createHttpError(409, `Lead is already marked ${nextStatus}`);
    }

    const wasTerminal = TERMINAL_LEAD_STATUSES.includes(previousStatus);
    if (wasTerminal && !payload.reopenReason) {
      throw createHttpError(
        400,
        'Reopening a converted or lost lead requires an explicit reason',
        [
          {
            field: 'reopenReason',
            message: 'Provide a reason for reopening this lead',
          },
        ]
      );
    }

    const now = new Date();
    const setFields = {
      status: nextStatus,
      updatedAt: now,
    };

    if (nextStatus === LEAD_STATUS.CONTACTED && !existing.lastContactedAt) {
      setFields.lastContactedAt = now;
    }

    if (wasTerminal) {
      setFields.admission = null;
      setFields.loss = null;
      setFields.convertedAt = null;
      setFields.lostAt = null;
    }

    const resolvePendingFollowUps = async (reasonText) => {
      const pending = await db
        .collection('followups')
        .find(
          {
            leadId: leadObjectId,
            status: FOLLOWUP_STATUS.PENDING,
          },
          { session }
        )
        .toArray();

      if (pending.length === 0) return 0;

      await db.collection('followups').updateMany(
        {
          leadId: leadObjectId,
          status: FOLLOWUP_STATUS.PENDING,
        },
        {
          $set: {
            status: FOLLOWUP_STATUS.CANCELLED,
            cancelledAt: now,
            cancellationReason: reasonText,
            updatedAt: now,
          },
        },
        { session }
      );

      for (const fu of pending) {
        await appendActivity(
          db,
          {
            leadId: leadObjectId,
            type: SYSTEM_ACTIVITY_TYPES.FOLLOW_UP_CANCELLED,
            communicationMethod: fu.communicationMethod,
            description: `Automatically resolved pending follow-up (${reasonText})`,
            followUpId: fu._id,
            previousValue: { status: FOLLOWUP_STATUS.PENDING },
            newValue: {
              status: FOLLOWUP_STATUS.CANCELLED,
              reason: reasonText,
            },
            actorId,
            createdAt: now,
          },
          session
        );
      }
      return pending.length;
    };

    if (wasTerminal) {
      await appendActivity(
        db,
        {
          leadId: leadObjectId,
          type: SYSTEM_ACTIVITY_TYPES.LEAD_REOPENED,
          description: `Reopened lead from ${previousStatus} to ${nextStatus}: ${payload.reopenReason}`,
          previousValue: { status: previousStatus },
          newValue: { status: nextStatus, reason: payload.reopenReason },
          actorId,
          createdAt: now,
        },
        session
      );
    }

    if (nextStatus === LEAD_STATUS.CONVERTED) {
      setFields.admission = payload.admission;
      setFields.convertedAt = now;
      setFields.loss = null;
      setFields.lostAt = null;

      await db
        .collection('leads')
        .updateOne({ _id: leadObjectId }, { $set: setFields }, { session });

      await resolvePendingFollowUps('Lead converted to admission');

      await appendActivity(
        db,
        {
          leadId: leadObjectId,
          type: SYSTEM_ACTIVITY_TYPES.LEAD_CONVERTED,
          description: `Converted lead to admission (${payload.admission.enrolledCourseName})`,
          previousValue: { status: previousStatus },
          newValue: {
            status: LEAD_STATUS.CONVERTED,
            enrolledCourseName: payload.admission.enrolledCourseName,
            admissionDate: payload.admission.admissionDate.toISOString(),
            finalFee: payload.admission.finalFee,
          },
          actorId,
          createdAt: now,
        },
        session
      );
      return;
    }

    if (nextStatus === LEAD_STATUS.LOST) {
      setFields.loss = payload.loss;
      setFields.lostAt = now;
      setFields.admission = null;
      setFields.convertedAt = null;

      await db
        .collection('leads')
        .updateOne({ _id: leadObjectId }, { $set: setFields }, { session });

      await resolvePendingFollowUps(`Lead marked lost: ${payload.loss.reason}`);

      await appendActivity(
        db,
        {
          leadId: leadObjectId,
          type: SYSTEM_ACTIVITY_TYPES.LEAD_LOST,
          description: `Marked lead as lost: ${payload.loss.reason}`,
          previousValue: { status: previousStatus },
          newValue: {
            status: LEAD_STATUS.LOST,
            reason: payload.loss.reason,
            remarks: payload.loss.remarks,
          },
          actorId,
          createdAt: now,
        },
        session
      );
      return;
    }

    await db
      .collection('leads')
      .updateOne({ _id: leadObjectId }, { $set: setFields }, { session });

    if (!wasTerminal) {
      await appendActivity(
        db,
        {
          leadId: leadObjectId,
          type: SYSTEM_ACTIVITY_TYPES.LEAD_STATUS_CHANGED,
          description: payload.note
            ? `Changed status from ${previousStatus} to ${nextStatus} (${payload.note})`
            : `Changed status from ${previousStatus} to ${nextStatus}`,
          previousValue: { status: previousStatus },
          newValue: { status: nextStatus },
          actorId,
          createdAt: now,
        },
        session
      );
    }
  });

  return getLeadById(leadId);
}

async function archiveLead(leadId, actorId) {
  const leadObjectId = parseObjectId(leadId, 'leadId');

  await runInTransaction(async ({ db, session }) => {
    const existing = await db
      .collection('leads')
      .findOne({ _id: leadObjectId }, { session });

    if (!existing) {
      throw createHttpError(404, 'Lead not found');
    }
    if (existing.isArchived) {
      throw createHttpError(409, 'Lead is already archived');
    }

    const now = new Date();
    await db.collection('leads').updateOne(
      { _id: leadObjectId },
      { $set: { isArchived: true, archivedAt: now, updatedAt: now } },
      { session }
    );

    await appendActivity(
      db,
      {
        leadId: leadObjectId,
        type: SYSTEM_ACTIVITY_TYPES.LEAD_ARCHIVED,
        description: 'Lead archived',
        previousValue: { isArchived: false },
        newValue: { isArchived: true },
        actorId,
        createdAt: now,
      },
      session
    );
  });

  return getLeadById(leadId);
}

async function restoreLead(leadId, actorId) {
  const leadObjectId = parseObjectId(leadId, 'leadId');

  await runInTransaction(async ({ db, session }) => {
    const existing = await db
      .collection('leads')
      .findOne({ _id: leadObjectId }, { session });

    if (!existing) {
      throw createHttpError(404, 'Lead not found');
    }
    if (!existing.isArchived) {
      throw createHttpError(409, 'Lead is not archived');
    }

    const now = new Date();
    await db.collection('leads').updateOne(
      { _id: leadObjectId },
      { $set: { isArchived: false, archivedAt: null, updatedAt: now } },
      { session }
    );

    await appendActivity(
      db,
      {
        leadId: leadObjectId,
        type: SYSTEM_ACTIVITY_TYPES.LEAD_RESTORED,
        description: 'Lead restored to active enquiries',
        previousValue: { isArchived: true },
        newValue: { isArchived: false },
        actorId,
        createdAt: now,
      },
      session
    );
  });

  return getLeadById(leadId);
}

async function deleteLead(leadId) {
  const leadObjectId = parseObjectId(leadId, 'leadId');

  await runInTransaction(async ({ db, session }) => {
    const existing = await db
      .collection('leads')
      .findOne({ _id: leadObjectId }, { session });

    if (!existing) {
      throw createHttpError(404, 'Lead not found');
    }

    const now = new Date();
    await Promise.all([
      db.collection('followups').deleteMany({ leadId: leadObjectId }, { session }),
      db.collection('activities').deleteMany({ leadId: leadObjectId }, { session }),
      db.collection('ai_message_drafts').deleteMany({ leadId: leadObjectId }, { session }),
      db.collection('ai_action_proposals').updateMany(
        { leadId: leadObjectId, status: 'pending' },
        {
          $set: {
            status: 'expired',
            error: 'Lead was permanently deleted',
            updatedAt: now,
          },
        },
        { session }
      ),
      db.collection('leads').deleteOne({ _id: leadObjectId }, { session }),
    ]);
  });
}

// --- Routes ---

const router = express.Router();

router.use(requireAuth);

router.get('/options', async (_req, res, next) => {
  try {
    const options = await getLeadCatalogOptions();
    return res.status(200).json({
      success: true,
      message: 'Lead options fetched',
      data: options,
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/duplicates', async (req, res, next) => {
  try {
    const mobileErrors = [];
    const mobile = validateSearchParam(req.query.mobile, mobileErrors, 'mobile', 30);
    if (mobileErrors.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid duplicate check query',
        errors: mobileErrors,
      });
    }
    const excludeId =
      typeof req.query.excludeId === 'string' ? req.query.excludeId : null;
    const duplicates = await findDuplicateLeads(mobile, excludeId);

    return res.status(200).json({
      success: true,
      message: 'Duplicate check complete',
      data: { duplicates },
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const { data, errors } = validateListLeadsQuery(req.query);
    if (errors) {
      return res.status(400).json({
        success: false,
        message: 'Invalid lead query parameters',
        errors,
      });
    }

    const result = await listLeads(data);
    return res.status(200).json({
      success: true,
      message: 'Leads fetched',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const { data, errors } = validateCreateLead(req.body);
    if (errors) {
      return res.status(400).json({
        success: false,
        message: 'Invalid lead input',
        errors,
      });
    }

    const lead = await createLead(data, req.operator.id);
    return res.status(201).json({
      success: true,
      message: 'Lead created',
      data: { lead },
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const lead = await getLeadById(req.params.id);
    return res.status(200).json({
      success: true,
      message: 'Lead fetched',
      data: { lead },
    });
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const { data, errors } = validateUpdateLead(req.body);
    if (errors) {
      return res.status(400).json({
        success: false,
        message: 'Invalid lead update input',
        errors,
      });
    }

    const lead = await updateLead(req.params.id, data, req.operator.id);
    return res.status(200).json({
      success: true,
      message: 'Lead updated',
      data: { lead },
    });
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id/status', async (req, res, next) => {
  try {
    const { data, errors } = validateChangeLeadStatus(req.body);
    if (errors) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status transition input',
        errors,
      });
    }

    const lead = await changeLeadStatus(req.params.id, data, req.operator.id);
    return res.status(200).json({
      success: true,
      message: 'Lead status updated',
      data: { lead },
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/archive', async (req, res, next) => {
  try {
    const lead = await archiveLead(req.params.id, req.operator.id);
    return res.status(200).json({
      success: true,
      message: 'Lead archived',
      data: { lead },
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/restore', async (req, res, next) => {
  try {
    const lead = await restoreLead(req.params.id, req.operator.id);
    return res.status(200).json({
      success: true,
      message: 'Lead restored',
      data: { lead },
    });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    if (env.demoMode) {
      return res.status(403).json({
        success: false,
        message: 'Permanent lead deletion is disabled in demo mode.',
        errors: [],
      });
    }
    await deleteLead(req.params.id);
    return res.status(200).json({
      success: true,
      message: 'Lead deleted permanently',
      data: null,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = {
  router,
  validateCreateLead,
  validateUpdateLead,
  validateChangeLeadStatus,
  validateListLeadsQuery,
  ensureDefaultCatalog,
  getLeadCatalogOptions,
  findDuplicateLeads,
  listLeads,
  getLeadById,
  createLead,
  updateLead,
  changeLeadStatus,
  archiveLead,
  restoreLead,
  deleteLead,
};
