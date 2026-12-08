// JSON API used by the Ajax "Load More" button (public/js/main.js).
const express = require('express');
const router = express.Router();
const Post = require('../models/Post');
const { readingTime, formatDate, firstName } = require('../utils/format');

const CATEGORIES = ['Health Tip', 'Announcement'];
const PAGE_SIZE = 6;

// GET /api/posts?skip=N&category=X&q=... — returns the next 6 posts as JSON.
// Must apply the SAME filters as the Blog page so Load More continues the list.
router.get('/posts', async (req, res, next) => {
  try {
    const skip = Math.max(0, parseInt(req.query.skip, 10) || 0);
    const category = CATEGORIES.includes(req.query.category) ? req.query.category : null;
    const q = String(req.query.q || '').slice(0, 100).trim();

    const filter = {};
    if (category) filter.category = category;
    if (q) {
      const safe = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); // escape regex specials
      const rx = new RegExp(safe, 'i');
      filter.$or = [{ title: rx }, { content: rx }];
    }

    const posts = await Post.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(PAGE_SIZE)
      .populate('author', 'fullName');
    const total = await Post.countDocuments(filter);

    // Send card-ready fields so main.js can build identical cards to the Pug mixin
    res.json({
      posts: posts.map((p) => ({
        _id: p._id,
        title: p.title,
        category: p.category,
        content: p.content,
        imageUrl: p.imageUrl || null,
        dateText: formatDate(p.createdAt),
        authorFirst: firstName(p.author && p.author.fullName),
        minutes: readingTime(p.content)
      })),
      hasMore: skip + posts.length < total
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
