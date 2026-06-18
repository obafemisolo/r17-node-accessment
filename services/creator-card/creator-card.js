const validator = require('@app-core/validator');
const { throwAppError } = require('@app-core/errors');
const { randomBytes } = require('@app-core/randomness');
const creatorCardRepository = require('@app/repository/creator-card');

const createCreatorCardSpec = `
root {
    title string<minLength:3|maxLength:100>
  
    description? string<maxLength:500>
  
    slug? string<minLength:5|maxLength:50>
  
    creator_reference string<length:20>
  
    status string(draft|published)
  
    access_type? string(public|private)
  
    access_code? string<length:6>
  
    links[]? {
      title string<minLength:1|maxLength:100>
      url string<maxLength:200>
    }
  
    service_rates? {
      currency string(NGN|USD|GBP|GHS)
  
      rates[] {
        name string<minLength:3|maxLength:100>
        description? string<maxLength:250>
        amount number<min:1>
      }
    }
  }
`;

const deleteCreatorCardSpec = `
root {
    creator_reference string<length:20>
  }
`;

const parsedCreateCreatorSpec = validator.parse(createCreatorCardSpec);
const parsedDeleteCreatorSpec = validator.parse(deleteCreatorCardSpec);

const ACCESS_CODE_REGEX = /^[a-zA-Z0-9]{6}$/;
const SLUG_REGEX = /^[a-zA-Z0-9_-]+$/;
const URL_REGEX = /^https?:\/\//;

function serializeCreatorCard(card, options = {}) {
  if (!card) return null;

  const { includeAccessCode = true } = options;
  const serialized = {
    id: card._id,
    title: card.title,
    description: card.description,
    slug: card.slug,
    creator_reference: card.creator_reference,
    links: card.links || [],
    service_rates: card.service_rates,
    status: card.status,
    access_type: card.access_type || 'public',
    created: card.created,
    updated: card.updated,
    deleted: card.deleted === undefined ? null : card.deleted,
  };

  if (includeAccessCode) {
    serialized.access_code = card.access_code || null;
  }

  Object.keys(serialized).forEach((key) => {
    if (serialized[key] === undefined) {
      delete serialized[key];
    }
  });

  return serialized;
}

function assertValidSlug(slug) {
  if (!SLUG_REGEX.test(slug)) {
    throwAppError('slug can only contain letters, numbers, hyphens and underscores');
  }
}

function assertValidAccessRules(data) {
  if (data.access_type === 'private' && !data.access_code) {
    throwAppError('access_code is required when access_type is private', 'AC01');
  }

  if (data.access_type === 'public' && data.access_code) {
    throwAppError('access_code can only be set on private cards', 'AC05');
  }

  if (data.access_code && !ACCESS_CODE_REGEX.test(data.access_code)) {
    throwAppError('access_code must be exactly 6 alphanumeric characters');
  }
}

function assertValidLinks(links = []) {
  links.forEach((link) => {
    if (!URL_REGEX.test(link.url)) {
      throwAppError('links.url must start with http:// or https://');
    }
  });
}

function assertValidServiceRates(serviceRates) {
  if (!serviceRates) return;

  if (!Array.isArray(serviceRates.rates) || serviceRates.rates.length === 0) {
    throwAppError('service_rates.rates must be a non-empty array');
  }

  serviceRates.rates.forEach((rate) => {
    if (!Number.isInteger(rate.amount)) {
      throwAppError('service_rates.rates.amount must be a positive integer');
    }
  });
}

function buildSlugFromTitle(title) {
  return title
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9_-]/g, '');
}

function appendRandomSuffix(slug) {
  const suffix = randomBytes(6);
  const base = slug.slice(0, 43);
  return `${base}-${suffix}`;
}

async function slugExists(slug) {
  const existingCard = await creatorCardRepository.findOne({ query: { slug } });
  return !!existingCard;
}

async function generateUniqueSlug(title) {
  let slug = buildSlugFromTitle(title).slice(0, 50);

  if (slug.length < 5 || (await slugExists(slug))) {
    slug = appendRandomSuffix(slug);
  }

  const isExisting = await slugExists(slug);

  while (isExisting) {
    slug = appendRandomSuffix(buildSlugFromTitle(title));
  }

  return slug;
}

function normalizeCreatePayload(data) {
  return {
    ...data,
    access_type: data.access_type || 'public',
    links: data.links || [],
  };
}

async function createCreatorCard(serviceData) {
  const validatedData = validator.validate(serviceData, parsedCreateCreatorSpec);

  const payload = normalizeCreatePayload(validatedData);

  if (payload.slug) {
    assertValidSlug(payload.slug);
  } else {
    payload.slug = await generateUniqueSlug(payload.title);
  }

  assertValidAccessRules(payload);
  assertValidLinks(payload.links);
  assertValidServiceRates(payload.service_rates);

  if (serviceData.slug && (await slugExists(payload.slug))) {
    throwAppError('Slug is already taken', 'SL02');
  }

  try {
    const createdCard = await creatorCardRepository.create(payload);
    return serializeCreatorCard(createdCard);
  } catch (error) {
    if (error.errorCode === 'DUPLICATE_RECORD') {
      throwAppError('Slug is already taken', 'SL02');
    }

    throw error;
  }
}

async function getCreatorCard(slug, query = {}) {
  const card = await creatorCardRepository.findOne({ query: { slug, deleted: null } });

  if (!card) {
    throwAppError('Creator card not found', 'NF01');
  }

  if (card.status === 'draft') {
    throwAppError('Creator card not found', 'NF02');
  }

  if (card.access_type === 'private' && !query.access_code) {
    throwAppError('This card is private. An access code is required', 'AC03');
  }

  if (card.access_type === 'private' && query.access_code !== card.access_code) {
    throwAppError('Invalid access code', 'AC04');
  }

  return serializeCreatorCard(card, { includeAccessCode: false });
}

async function deleteCreatorCard(slug, serviceData) {
  validator.validate(serviceData, parsedDeleteCreatorSpec);

  const card = await creatorCardRepository.findOne({ query: { slug, deleted: null } });

  if (!card) {
    throwAppError('Creator card not found', 'NF01');
  }

  const deleted = Date.now();

  await creatorCardRepository.updateOne({
    query: { slug, deleted: null },
    updateValues: { deleted, updated: deleted },
  });

  return serializeCreatorCard({ ...card, deleted, updated: deleted });
}

module.exports = {
  createCreatorCard,
  getCreatorCard,
  deleteCreatorCard,
};
