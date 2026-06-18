const assert = require('assert');
const createMockServer = require('@app-core/mock-server');
const { MockModelStubs } = require('@app/mock-models');

const creatorCardStubs = MockModelStubs.CreatorCard;
const server = createMockServer(['endpoints/creator-card']);

function createCard(overrides = {}) {
  return {
    _id: '01ABCDEFABCDEFABCDEFABCDE',
    title: 'George Cooks',
    description: 'Weekly cooking podcast',
    slug: 'george-cooks',
    creator_reference: 'crt_8f2k1m9x4p7w3q5z',
    links: [{ title: 'YouTube', url: 'https://youtube.com/@georgecooks' }],
    service_rates: {
      currency: 'NGN',
      rates: [{ name: 'IG Story Post', description: 'One story mention', amount: 5000000 }],
    },
    status: 'published',
    access_type: 'public',
    access_code: null,
    created: 1767052800000,
    updated: 1767052800000,
    deleted: null,
    ...overrides,
  };
}

describe('creator cards', () => {
  beforeEach(() => {
    creatorCardStubs.findOne.default = () => null;
    creatorCardStubs.updateOne.default = () => ({ acknowledged: true, modifiedCount: 1 });
  });

  it('creates a public creator card at the root endpoint', async () => {
    const response = await server.post('/creator-cards', {
      body: {
        title: 'George Cooks',
        description: 'Weekly cooking podcast',
        slug: 'george-cooks',
        creator_reference: 'crt_8f2k1m9x4p7w3q5z',
        links: [{ title: 'YouTube', url: 'https://youtube.com/@georgecooks' }],
        service_rates: {
          currency: 'NGN',
          rates: [{ name: 'IG Story Post', description: 'One story mention', amount: 5000000 }],
        },
        status: 'published',
      },
    });

    assert.strictEqual(response.statusCode, 200);
    assert.strictEqual(response.data.status, 'success');
    assert.strictEqual(response.data.message, 'Creator Card Created Successfully.');
    assert.strictEqual(response.data.data.slug, 'george-cooks');
    assert.strictEqual(response.data.data.access_type, 'public');
    assert.strictEqual(response.data.data.access_code, null);
    assert.ok(response.data.data.id);
    assert.strictEqual(Object.hasOwn(response.data.data, '_id'), false);
  });

  it('auto-generates a slug from the title', async () => {
    const response = await server.post('/creator-cards', {
      body: {
        title: 'Ada Designs Things',
        creator_reference: 'crt_a1b2c3d4e5f6g7h8',
        status: 'published',
      },
    });

    assert.strictEqual(response.statusCode, 200);
    assert.strictEqual(response.data.data.slug, 'ada-designs-things');
  });

  it('rejects duplicate client-provided slugs with SL02', async () => {
    creatorCardStubs.findOne.default = () => createCard();

    const response = await server.post('/creator-cards', {
      body: {
        title: 'Another George',
        slug: 'george-cooks',
        creator_reference: 'crt_m1n2b3v4c5x6z7l8',
        status: 'published',
      },
    });

    assert.strictEqual(response.statusCode, 400);
    assert.strictEqual(response.data.status, 'error');
    assert.strictEqual(response.data.code, 'SL02');
  });

  it('enforces private card access-code rules on create', async () => {
    const missingCode = await server.post('/creator-cards', {
      body: {
        title: 'VIP Rate Card',
        creator_reference: 'crt_x9y8z7w6v5u4t3s2',
        status: 'published',
        access_type: 'private',
      },
    });

    assert.strictEqual(missingCode.statusCode, 400);
    assert.strictEqual(missingCode.data.code, 'AC01');

    const publicCode = await server.post('/creator-cards', {
      body: {
        title: 'Public Card',
        creator_reference: 'crt_q1w2e3r4t5y6u7i8',
        status: 'published',
        access_type: 'public',
        access_code: 'A1B2C3',
      },
    });

    assert.strictEqual(publicCode.statusCode, 400);
    assert.strictEqual(publicCode.data.code, 'AC05');
  });

  it('retrieves public cards without leaking access_code', async () => {
    creatorCardStubs.findOne.default = () => createCard();

    const response = await server.get('/creator-cards/george-cooks');

    assert.strictEqual(response.statusCode, 200);
    assert.strictEqual(response.data.message, 'Creator Card Retrieved Successfully.');
    assert.strictEqual(response.data.data.id, '01ABCDEFABCDEFABCDEFABCDE');
    assert.strictEqual(Object.hasOwn(response.data.data, 'access_code'), false);
    assert.strictEqual(Object.hasOwn(response.data.data, '_id'), false);
  });

  it('applies retrieval access rules in the required order', async () => {
    creatorCardStubs.findOne.default = () => null;
    const notFound = await server.get('/creator-cards/does-not-exist-123');
    assert.strictEqual(notFound.statusCode, 404);
    assert.strictEqual(notFound.data.code, 'NF01');

    creatorCardStubs.findOne.default = () => createCard({ status: 'draft' });
    const draft = await server.get('/creator-cards/george-cooks');
    assert.strictEqual(draft.statusCode, 404);
    assert.strictEqual(draft.data.code, 'NF02');

    creatorCardStubs.findOne.default = () =>
      createCard({ access_type: 'private', access_code: 'A1B2C3' });
    const missingAccessCode = await server.get('/creator-cards/george-cooks');
    assert.strictEqual(missingAccessCode.statusCode, 403);
    assert.strictEqual(missingAccessCode.data.code, 'AC03');

    const wrongAccessCode = await server.get('/creator-cards/george-cooks?access_code=WRONG1');
    assert.strictEqual(wrongAccessCode.statusCode, 403);
    assert.strictEqual(wrongAccessCode.data.code, 'AC04');

    const correctAccessCode = await server.get('/creator-cards/george-cooks?access_code=A1B2C3');
    assert.strictEqual(correctAccessCode.statusCode, 200);
    assert.strictEqual(Object.hasOwn(correctAccessCode.data.data, 'access_code'), false);
  });

  it('deletes an existing card and returns the deleted card format', async () => {
    creatorCardStubs.findOne.default = () => createCard();

    const response = await server.delete('/creator-cards/george-cooks', {
      body: { creator_reference: 'crt_8f2k1m9x4p7w3q5z' },
    });

    assert.strictEqual(response.statusCode, 200);
    assert.strictEqual(response.data.message, 'Creator Card Deleted Successfully.');
    assert.strictEqual(response.data.data.id, '01ABCDEFABCDEFABCDEFABCDE');
    assert.strictEqual(response.data.data.access_code, null);
    assert.ok(response.data.data.deleted);
    assert.strictEqual(Object.hasOwn(response.data.data, '_id'), false);
  });
});
