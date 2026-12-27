const router = require('express').Router();
const mongoose = require('mongoose');
const Post = require('../models/post.model');
const { authenticate } = require('../middleware/auth.middleware');
const schema = new mongoose.Schema({
  user: String, kind: String, target: String
}, { timestamps: true });
schema.index({user:1, kind:1, target:1}, { unique:true });
schema.index({kind:1, target:1});
const Entry = mongoose.model('LibraryEntry', schema);
router.use(authenticate);

router.put('/:id/:kind', async (req,res,next) => {
  try {
    const { id, kind } = req.params;
    if (!['like','bookmark','read','follow'].includes(kind) || typeof req.body.active !== 'boolean') {
      return res.sendStatus(400);
    }
    const post = await Post.findOne({_id:id, status:'published'}, 'authorId');
    if (!post) return res.sendStatus(404);
    const key = {user:req.user.sub, kind, target:kind === 'follow' ? post.authorId : id};
    if (req.body.active) await Entry.updateOne(key, { $set: key }, { upsert:true });
    else await Entry.deleteOne(key);
    res.sendStatus(204);
  } catch (error) { next(error); }
});

router.get('/state/:id', async (req,res,next) => {
  try {
    const target = req.params.id;
    const post = await Post.findOne({_id:target, status:'published'}, 'authorId');
    if (!post) return res.sendStatus(404);
    const entries = await Entry.find({ user:req.user.sub, target:{$in:[target, post.authorId]} });
    res.json({active:entries.map(item => item.kind), likes:await Entry.countDocuments({kind:'like',target})});
  } catch (error) { next(error); }
});

module.exports = { router, Entry };
