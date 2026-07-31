const router = require('express').Router();
const MediaController = require('../controllers/media.controller');
const { authenticate, authorize } = require('../middleware/auth.middleware');
const { upload } = require('../middleware/upload.middleware');

router.use(authenticate);

router.post('/upload',
  authorize('admin', 'editor', 'contributor'),
  upload.single('file'),
  MediaController.uploadImage
);
router.post('/upload-multiple',
  authorize('admin', 'editor', 'contributor'),
  upload.array('files', 5),
  MediaController.uploadMultiple
);
router.get('/presign',
  authorize('admin', 'editor', 'contributor'),
  MediaController.getPresignedUrl
);
router.delete('/',
  authorize('admin', 'editor', 'contributor'),
  MediaController.deleteFile
);

module.exports = router;
