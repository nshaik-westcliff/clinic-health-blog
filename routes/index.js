// Public pages: Home and Blog.
const express = require('express');
const router = express.Router();
const Post = require('../models/Post');

const CATEGORIES = ['Health Tip', 'Announcement'];
const PAGE_SIZE = 6; // posts shown per "page" / per Load More click

// Build a MongoDB filter from the ?category= query string (ignore bad values)
function categoryFilter(req) {
  const category = CATEGORIES.includes(req.query.category) ? req.query.category : null;
  return { category, filter: category ? { category } : {} };
}

// GET / — home page: latest 6 posts, optional category filter
router.get('/', async (req, res, next) => {
  try {
    const { category, filter } = categoryFilter(req);
    const posts = await Post.find(filter).sort({ createdAt: -1 }).limit(PAGE_SIZE);
    const total = await Post.countDocuments(filter);
    res.render('index', { title: 'Home', posts, category, hasMore: total > posts.length });
  } catch (err) {
    next(err); // pass errors to the error handler in app.js
  }
});

// GET /blog — all posts (first 6 shown, the rest load via Ajax "Load More")
router.get('/blog', async (req, res, next) => {
  try {
    const { category, filter } = categoryFilter(req);
    const posts = await Post.find(filter).sort({ createdAt: -1 }).limit(PAGE_SIZE);
    const total = await Post.countDocuments(filter);
    res.render('blog', { title: 'Blog', posts, category, hasMore: total > posts.length });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
