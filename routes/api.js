// JSON API used by the Ajax "Load More" button (public/js/main.js).
const express = require('express');
const router = express.Router();
const Post = require('../models/Post');

const CATEGORIES = ['Health Tip', 'Announcement'];
const PAGE_SIZE = 6;

// GET /api/posts?skip=N&category=X — returns the next 6 posts as JSON
router.get('/posts', async (req, res, next) => {
  try {
    const skip = Math.max(0, parseInt(req.query.skip, 10) || 0);
    const category = CATEGORIES.includes(req.query.category) ? req.query.category : null;
    const filter = category ? { category } : {};

    const posts = await Post.find(filter).sort({ createdAt: -1 }).skip(skip).limit(PAGE_SIZE);
    const total = await Post.countDocuments(filter);

    // Send only what the cards need, plus a flag so the button can hide itself
    res.json({
      posts: posts.map((p) => ({
        _id: p._id,
        title: p.title,
        category: p.category,
        content: p.content
      })),
      hasMore: skip + posts.length < total
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
