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

router.get('/feed/:kind', async (req,res,next) => {
  try {
    const { kind } = req.params;
    if (!['read','bookmark','like','follow'].includes(kind)) return res.sendStatus(400);
    const user = req.user.sub;
    const entries = await Entry.find({user,kind}).sort({updatedAt:-1}).limit(100).lean();
    const ids = entries.map(e => e.target);
    const following = kind === 'follow';
    const filter = following ? {authorId:{$in:ids}} : {_id:{$in:ids}};
    const posts = await Post.find({...filter,status:'published'},'-body -revisions')
      .sort({publishedAt:-1}).limit(100).lean();
    if (following) {
      const read = await Entry.distinct('target',{user,kind:'read',target:{$in:posts.map(p=>String(p._id))}});
      for (const post of posts) {
        const since = entries.find(e => e.target === post.authorId).createdAt;
        post.unread = post.publishedAt >= since && !read.includes(String(post._id));
      }
    } else posts.sort((a,b)=>ids.indexOf(String(a._id))-ids.indexOf(String(b._id)));
    res.json({posts});
  } catch (error) { next(error); }
});

module.exports = { router, Entry };
