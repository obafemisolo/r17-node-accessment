const { createHandler } = require('@app-core/server');
const { appLogger } = require('@app-core/logger');
const { getCreatorCard } = require('@app/services/creator-card/creator-card');

module.exports = createHandler({
  path: '/creator-cards/:slug',
  method: 'get',
  middlewares: [],
  async onResponseEnd(rc, rs) {
    appLogger.info({ requestContext: rc, response: rs }, 'creator-card-get-completed');
  },
  async handler(rc, helpers) {
    const response = await getCreatorCard(rc.params.slug, rc.query);

    return {
      status: helpers.http_statuses.HTTP_200_OK,
      message: 'Creator Card Retrieved Successfully.',
      data: response,
    };
  },
});
