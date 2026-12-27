const { Client } = require('@elastic/elasticsearch');
const logger = require('../utils/logger');

const INDEX = process.env.ELASTICSEARCH_INDEX || 'inkspace_posts';

const client = new Client({
  node: process.env.ELASTICSEARCH_URL || 'http://localhost:9200',
  requestTimeout: 10000,
});

const INDEX_MAPPING = {
  settings: {
    number_of_shards:   1,
    number_of_replicas: 0,
    analysis: {
      analyzer: {
        inkspace_analyzer: {
          type:      'custom',
          tokenizer: 'standard',
          filter:    ['lowercase', 'asciifolding', 'stop', 'snowball'],
        },
      },
    },
  },
  mappings: {
    properties: {
      postId:         { type: 'keyword' },
      slug:           { type: 'keyword' },
      title:          { type: 'text', analyzer: 'inkspace_analyzer' },
      excerpt:        { type: 'text', analyzer: 'inkspace_analyzer' },
      body:           { type: 'text', analyzer: 'inkspace_analyzer' },
      tags:           { type: 'keyword' },
      authorId:       { type: 'keyword' },
      authorUsername: { type: 'keyword' },
      publishedAt:    { type: 'date' },
      viewCount:      { type: 'integer' },
    },
  },
};

async function connectElasticsearch() {
  let retries = 10;
  while (retries > 0) {
    try {
      await client.ping();
      logger.info('Elasticsearch connected');
      await new Promise(resolve => setTimeout(resolve, 2000));
      await ensureIndex();
      return;
    } catch (err) {
      retries--;
      // Log the ACTUAL error message so we can see what is failing
      logger.warn('Elasticsearch error: ' + err.message);
      logger.warn('Error details: ' + JSON.stringify(err.meta?.body || err));
      await new Promise(resolve => setTimeout(resolve, 3000));
    }
  }
  logger.warn('Elasticsearch unavailable after all retries');
}

async function ensureIndex() {
  try {
    const exists = await client.indices.exists({ index: INDEX });
    if (!exists) {
      await client.indices.create({
        index: INDEX,
        settings: INDEX_MAPPING.settings,
        mappings: INDEX_MAPPING.mappings,
      });
      logger.info(`Elasticsearch index "${INDEX}" created`);
    } else {
      logger.info(`Elasticsearch index "${INDEX}" already exists`);
    }
  } catch (err) {
    // If index already exists ignore the error
    if (err.message && err.message.includes('resource_already_exists')) {
      logger.info(`Elasticsearch index "${INDEX}" already exists`);
      return;
    }
    throw err;
  }
}

// Keep a minimal deletion marker so delayed deliveries cannot revive removed articles.
async function writeVersioned(request, version) {
  try {
    await client.index({ ...request, ...(version ? { version, version_type: 'external_gte' } : {}) });
  } catch (err) {
    if (!version || err.meta?.statusCode !== 409) throw err;
  }
}

async function indexPost(post) {
  await writeVersioned({
    index: INDEX,
    id:    post.postId || post._id?.toString(),
    document: {
      postId:         post.postId || post._id?.toString(),
      slug:           post.slug,
      title:          post.title,
      excerpt:        post.excerpt || '',
      body:           post.body   || '',
      tags:           post.tags   || [],
      authorId:       post.authorId,
      authorUsername: post.authorUsername,
      publishedAt:    post.publishedAt,
      viewCount:      post.viewCount || 0,
    },
  }, post.version);
  logger.info('Post indexed', { postId: post.postId || post._id });
}

async function removePost(postId, version) {
  if (version) {
    return writeVersioned({ index: INDEX, id: postId, document: { removed: true } }, version);
  }
  try {
    await client.delete({ index: INDEX, id: postId });
    logger.info('Post removed from index', { postId });
  } catch (err) {
    if (err.meta?.statusCode !== 404) throw err;
  }
}

async function searchPosts({ query, tags, authorUsername, page = 1, limit = 10 }) {
  const from = (page - 1) * limit;
  const must  = [];
  const filter = [];

  if (query && query.trim()) {
    must.push({
      multi_match: {
        query,
        fields:     ['title^3', 'excerpt^2', 'body', 'tags^2'],
        type:       'best_fields',
        fuzziness:  'AUTO',
      },
    });
  }

  if (tags && tags.length > 0) {
    filter.push({ terms: { tags } });
  }

  if (authorUsername) {
    filter.push({ term: { authorUsername } });
  }

  const body = {
    query: { bool: { must, filter, must_not: [{ term: { removed: true } }] } },
    sort: query
      ? [{ _score: 'desc' }, { publishedAt: 'desc' }]
      : [{ publishedAt: 'desc' }],
    from,
    size:    limit,
    highlight: {
      fields: {
        title:   { number_of_fragments: 0 },
        excerpt: { number_of_fragments: 1, fragment_size: 150 },
      },
      pre_tags:  ['<mark>'],
      post_tags: ['</mark>'],
    },
  };

  const result = await client.search({ index: INDEX, body });

  const hits = result.hits.hits.map((h) => ({
    ...h._source,
    score:     h._score,
    highlight: h.highlight || {},
  }));

  return {
    hits,
    total: result.hits.total.value,
    page,
    limit,
    totalPages: Math.ceil(result.hits.total.value / limit),
  };
}

module.exports = { client, connectElasticsearch, indexPost, removePost, searchPosts };
