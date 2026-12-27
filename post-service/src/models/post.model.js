const mongoose = require('mongoose');
const slugify = require('slugify');

const PostSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    slug: { type: String, unique: true, index: true },
    body: { type: String, required: true },          // rich-text HTML / markdown
    excerpt: { type: String, maxlength: 500 },
    coverImageUrl: { type: String },
    status: {
      type: String,
      enum: ['draft', 'published', 'archived', 'deleted'],
      default: 'draft',
      index: true,
    },
    tags: [{ type: String, lowercase: true, trim: true }],
    seo: {
      metaTitle:       { type: String, maxlength: 70 },
      metaDescription: { type: String, maxlength: 160 },
    },
    // Author info denormalised from Auth Service
    authorId:       { type: String, required: true, index: true },
    authorUsername: { type: String, required: true },
    authorName:     { type: String },

    readingTimeMinutes: { type: Number, default: 1 },
    viewCount:          { type: Number, default: 0 },
    likeCount:          { type: Number, default: 0 },
    countVersion: Number,
    commentCount:       { type: Number, default: 0 },
    publishedAt:        { type: Date, index: true },
    syncVersion: Number,
    pendingSync: { type: Boolean, index: true },
    scheduledAt:        { type: Date },

    revisions: [
      {
        body:      String,
        savedAt:   { type: Date, default: Date.now },
        savedBy:   String,
      },
    ],
  },
  { timestamps: true, optimisticConcurrency: true }
);

// Auto-generate slug from title
PostSchema.pre('save', async function (next) {
  // Coalesce changes into the latest desired search state in this document's atomic write.
  if (this.status !== 'draft') this.scheduledAt = undefined;
  if (this.status === 'published' || this.isModified('status')) {
    this.pendingSync = true;
    this.syncVersion = Math.max(Date.now(), (this.syncVersion || 0) + 1);
  }
  if (this.isModified('title') || !this.slug) {
    let base = slugify(this.title, { lower: true, strict: true });
    let slug = base;
    let i = 1;
    while (await mongoose.model('Post').exists({ slug, _id: { $ne: this._id } })) {
      slug = `${base}-${i++}`;
    }
    this.slug = slug;
  }

  // Auto-calculate reading time (avg 200 wpm)
  if (this.isModified('body')) {
    const wordCount = this.body.replace(/<[^>]+>/g, '').split(/\s+/).length;
    this.readingTimeMinutes = Math.max(1, Math.ceil(wordCount / 200));
  }

  // Set publishedAt on first publish
  if (this.isModified('status') && this.status === 'published' && !this.publishedAt) {
    this.publishedAt = new Date();
  }

  next();
});

// Indexes for common queries
PostSchema.index({ status: 1, publishedAt: -1 });
PostSchema.index({ tags: 1, status: 1 });
PostSchema.index({ authorId: 1, status: 1 });

module.exports = mongoose.model('Post', PostSchema);
