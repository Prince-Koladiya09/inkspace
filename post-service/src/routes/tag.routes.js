const router = require('express').Router();
const TagController = require('../controllers/tag.controller');

router.get('/',           TagController.listTags);
router.get('/:tag/posts', TagController.postsByTag);

module.exports = router;
