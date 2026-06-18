const { createHandler } = require('@app-core/server');
const { appLogger } = require('@app-core/logger');
const { deleteCreatorCard } = require('@app/services/creator-card/creator-card');

module.exports = createHandler({
  path: '/creator-cards/:slug',
  method: 'delete',
  middlewares: [],
  async onResponseEnd(rc, rs) {
    appLogger.info({ requestContext: rc, response: rs }, 'creator-card-delete-completed');
  },
  async handler(rc, helpers) {
    const response = await deleteCreatorCard(rc.params.slug, rc.body);

    return {
      status: helpers.http_statuses.HTTP_200_OK,
      message: 'Creator Card Deleted Successfully.',
      data: response,
    };
  },
});
