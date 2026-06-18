const { ModelSchema, SchemaTypes, DatabaseModel } = require('@app-core/mongoose');

const modelName = 'creator_cards';

/**
 * @typedef {Object} CreatorCardModel
 * @property {String} _id
 * @property {String} title
 * @property {String} description
 * @property {String} slug
 * @property {String} creator_reference
 * @property {Array<Object>} links
 * @property {Object} service_rates
 * @property {String} status
 * @property {String} access_type
 * @property {String} access_code
 * @property {Number} created
 * @property {Number} updated
 * @property {Number|null} deleted
 */

const schemaConfig = {
  _id: { type: SchemaTypes.ULID, required: true },

  title: {
    type: SchemaTypes.String,
    required: true,
    minlength: 3,
    maxlength: 100,
  },

  description: {
    type: SchemaTypes.String,
    maxlength: 500,
  },

  slug: {
    type: SchemaTypes.String,
    required: true,
    minlength: 5,
    maxlength: 50,
    unique: true,
    index: true,
  },

  creator_reference: {
    type: SchemaTypes.String,
    required: true,
    minlength: 20,
    maxlength: 20,
    index: true,
  },

  links: {
    type: [
      {
        title: {
          type: SchemaTypes.String,
          required: true,
          minlength: 1,
          maxlength: 100,
        },
        url: {
          type: SchemaTypes.String,
          required: true,
          maxlength: 200,
        },
      },
    ],
    default: [],
  },

  service_rates: {
    type: {
      currency: {
        type: SchemaTypes.String,
        enum: ['NGN', 'USD', 'GBP', 'GHS'],
      },
      rates: {
        type: [
          {
            name: {
              type: SchemaTypes.String,
              minlength: 3,
              maxlength: 100,
            },
            description: {
              type: SchemaTypes.String,
              maxlength: 250,
            },
            amount: {
              type: SchemaTypes.Number,
              min: 1,
            },
          },
        ],
      },
    },
    required: false,
  },

  status: {
    type: SchemaTypes.String,
    enum: ['draft', 'published'],
    default: 'draft',
    required: true,
    index: true,
  },

  access_type: {
    type: SchemaTypes.String,
    enum: ['public', 'private'],
    default: 'public',
    required: true,
  },

  access_code: {
    type: SchemaTypes.String,
    minlength: 6,
    maxlength: 6,
  },

  created: {
    type: SchemaTypes.Number,
    required: true,
  },

  updated: {
    type: SchemaTypes.Number,
    required: true,
  },

  deleted: {
    type: SchemaTypes.Number,
    default: null,
  },
};

const modelSchema = new ModelSchema(schemaConfig, { collection: modelName });

/** @type {CreatorCardModel} */
module.exports = DatabaseModel.model(modelName, modelSchema);
