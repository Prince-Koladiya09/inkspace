const { PutObjectCommand, DeleteObjectCommand, ListObjectsV2Command } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const { GetObjectCommand } = require('@aws-sdk/client-s3');
const sharp = require('sharp');
const { v4: uuidv4 } = require('uuid');
const path = require('path');
const { s3Client, BUCKET } = require('../config/s3');
const logger = require('../utils/logger');

const PUBLIC_URL = process.env.S3_PUBLIC_URL || 'http://localhost:9000/inkspace-media';

function buildKey(folder, filename) {
  return `${folder}/${filename}`;
}

function getPublicUrl(key) {
  return `${PUBLIC_URL}/${key}`;
}

// POST /api/media/upload — single image
async function uploadImage(req, res, next) {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No file provided' });
    }

    const { folder = 'general', quality = 80 } = req.body;
    const allowedFolders = ['covers', 'avatars', 'general'];
    const safeFolder = allowedFolders.includes(folder) ? folder : 'general';

    const ext      = path.extname(req.file.originalname).toLowerCase().replace('.', '') || 'jpg';
    const filename = `${uuidv4()}.webp`; // Always convert to webp for efficiency
    const key      = buildKey(req.user.sub + '/' + safeFolder, filename);

    // Process image with sharp: resize, convert to webp, strip metadata
    let processedBuffer = sharp(req.file.buffer).rotate(); // auto-rotate from EXIF

    if (safeFolder === 'avatars') {
      processedBuffer = processedBuffer.resize(256, 256, { fit: 'cover', position: 'center' });
    } else if (safeFolder === 'covers') {
      processedBuffer = processedBuffer.resize(1200, 630, { fit: 'inside', withoutEnlargement: true });
    } else {
      processedBuffer = processedBuffer.resize(1920, 1080, { fit: 'inside', withoutEnlargement: true });
    }

    processedBuffer = processedBuffer.webp({ quality: parseInt(quality) || 80 });
    const finalBuffer = await processedBuffer.toBuffer();
    const metadata    = await sharp(finalBuffer).metadata();

    await s3Client.send(new PutObjectCommand({
      Bucket:      BUCKET,
      Key:         key,
      Body:        finalBuffer,
      ContentType: 'image/webp',
      Metadata: {
        uploadedBy: req.user.sub,
        originalName: req.file.originalname,
      },
    }));

    const url = getPublicUrl(key);

    logger.info('Image uploaded', { key, size: finalBuffer.length, userId: req.user.sub });

    res.status(201).json({
      success: true,
      data: {
        url,
        key,
        folder: safeFolder,
        size:   finalBuffer.length,
        width:  metadata.width,
        height: metadata.height,
        format: 'webp',
      },
    });
  } catch (err) {
    next(err);
  }
}

// POST /api/media/upload-multiple — up to 5 images
async function uploadMultiple(req, res, next) {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ success: false, message: 'No files provided' });
    }

    const { folder = 'general' } = req.body;
    const allowedFolders = ['covers', 'avatars', 'general'];
    const safeFolder = allowedFolders.includes(folder) ? folder : 'general';

    const uploaded = await Promise.all(req.files.map(async (file) => {
      const filename = `${uuidv4()}.webp`;
      const key      = buildKey(req.user.sub + '/' + safeFolder, filename);

      const finalBuffer = await sharp(file.buffer)
        .rotate()
        .resize(1920, 1080, { fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 80 })
        .toBuffer();

      await s3Client.send(new PutObjectCommand({
        Bucket:      BUCKET,
        Key:         key,
        Body:        finalBuffer,
        ContentType: 'image/webp',
        Metadata:    { uploadedBy: req.user.sub, originalName: file.originalname },
      }));

      return { url: getPublicUrl(key), key, size: finalBuffer.length };
    }));

    res.status(201).json({ success: true, data: { files: uploaded } });
  } catch (err) {
    next(err);
  }
}

// GET /api/media/presign — get a signed URL for client-side direct upload
async function getPresignedUrl(req, res, next) {
  try {
    const { filename, contentType, folder = 'general' } = req.query;
    if (!filename || !contentType) {
      return res.status(400).json({ success: false, message: 'filename and contentType required' });
    }

    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(contentType)) {
      return res.status(400).json({ success: false, message: 'Unsupported content type' });
    }

    const key = buildKey(req.user.sub + '/' + folder, `${uuidv4()}-${filename}`);
    const command = new PutObjectCommand({ Bucket: BUCKET, Key: key, ContentType: contentType });
    const signedUrl = await getSignedUrl(s3Client, command, { expiresIn: 300 }); // 5 min

    res.json({ success: true, data: { uploadUrl: signedUrl, key, publicUrl: getPublicUrl(key) } });
  } catch (err) {
    next(err);
  }
}

// DELETE /api/media — delete a file by key
async function deleteFile(req, res, next) {
  try {
    const { key } = req.body;
    if (!key) return res.status(400).json({ success: false, message: 'key required' });

    if (typeof key !== 'string' || key.includes('..') ||
        (req.user.role !== 'admin' && !key.startsWith(req.user.sub + '/'))) {
      return res.status(403).json({ message: 'File ownership required' });
    }
    await s3Client.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: key }));

    logger.info('File deleted', { key, userId: req.user.sub });
    res.json({ success: true, message: 'File deleted' });
  } catch (err) {
    next(err);
  }
}

module.exports = { uploadImage, uploadMultiple, getPresignedUrl, deleteFile };
