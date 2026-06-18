const { createHandler } = require('@app-core/server');
const { appLogger } = require('@app-core/logger');
const { createCreatorCard } = require('@app/services/creator-card/creator-card');

module.exports = createHandler({
  path: '/creator-cards',
  method: 'post',
  middlewares: [],
  async onResponseEnd(rc, rs) {
    appLogger.info({ requestContext: rc, response: rs }, 'creator-card-create-completed');
  },
  async handler(rc, helpers) {
    const payload = rc.body;

    const response = await createCreatorCard(payload);
    return {
      status: helpers.http_statuses.HTTP_200_OK,
      message: 'Creator Card Created Successfully.',
      data: response,
    };
  },
});
