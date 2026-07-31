const { S3Client, CreateBucketCommand, HeadBucketCommand, PutBucketPolicyCommand } = require('@aws-sdk/client-s3');
const logger = require('../utils/logger');

const s3Client = new S3Client({
  endpoint:        process.env.S3_ENDPOINT || 'http://localhost:9000',
  region:          process.env.S3_REGION   || 'us-east-1',
  credentials: {
    accessKeyId:     process.env.S3_ACCESS_KEY || 'minioadmin',
    secretAccessKey: process.env.S3_SECRET_KEY || 'minioadmin',
  },
  forcePathStyle: true, // required for MinIO
});

const BUCKET = process.env.S3_BUCKET || 'inkspace-media';

async function ensureBucketExists() {
  try {
    await s3Client.send(new HeadBucketCommand({ Bucket: BUCKET }));
    logger.info(`S3 bucket "${BUCKET}" already exists`);
  } catch (err) {
    if (err.name === 'NotFound' || err.$metadata?.httpStatusCode === 404) {
      await s3Client.send(new CreateBucketCommand({ Bucket: BUCKET }));
      // Make bucket publicly readable for images
      const policy = JSON.stringify({
        Version: '2012-10-17',
        Statement: [{
          Effect: 'Allow',
          Principal: { AWS: ['*'] },
          Action: ['s3:GetObject'],
          Resource: [`arn:aws:s3:::${BUCKET}/*`],
        }],
      });
      await s3Client.send(new PutBucketPolicyCommand({ Bucket: BUCKET, Policy: policy }));
      logger.info(`S3 bucket "${BUCKET}" created with public-read policy`);
    } else {
      throw err;
    }
  }
}

module.exports = { s3Client, BUCKET, ensureBucketExists };
