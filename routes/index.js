// Public pages: Home, Blog (with search) and About.
const express = require('express');
const router = express.Router();
const Post = require('../models/Post');

const CATEGORIES = ['Health Tip', 'Announcement'];
const PAGE_SIZE = 6; // posts shown per "page" / per Load More click

// Build a MongoDB filter from ?category= and ?q= (search).
// Regex special characters in q are escaped so user input can't break the query.
function buildFilter(req) {
  const category = CATEGORIES.includes(req.query.category) ? req.query.category : null;
  const q = String(req.query.q || '').slice(0, 100).trim();
  const filter = {};
  if (category) filter.category = category;
  if (q) {
    const safe = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); // escape regex specials
    const rx = new RegExp(safe, 'i');
    filter.$or = [{ title: rx }, { content: rx }];
  }
  return { category, q, filter };
}

// Fetch one "page" of posts (with author names) plus a has-more flag
async function pageOfPosts(filter) {
  const posts = await Post.find(filter)
    .sort({ createdAt: -1 })
    .limit(PAGE_SIZE)
    .populate('author', 'fullName');
  const total = await Post.countDocuments(filter);
  return { posts, hasMore: total > posts.length };
}

// GET / — home page: hero + latest 6 posts, optional category filter
router.get('/', async (req, res, next) => {
  try {
    const { category, filter } = buildFilter(req);
    const { posts, hasMore } = await pageOfPosts(filter);
    res.render('index', {
      title: 'Home',
      description: 'Trusted health tips and announcements from your clinic team.',
      posts, category, hasMore
    });
  } catch (err) {
    next(err); // pass errors to the error handler in app.js
  }
});

// GET /blog — all posts (6 at a time), with category filter AND text search (?q=)
router.get('/blog', async (req, res, next) => {
  try {
    const { category, q, filter } = buildFilter(req);
    const { posts, hasMore } = await pageOfPosts(filter);
    res.render('blog', {
      title: 'Blog',
      description: 'Browse all health tips and announcements from the clinic.',
      posts, category, q, hasMore
    });
  } catch (err) {
    next(err);
  }
});

// GET /about — clinic mission, team, hours
router.get('/about', (req, res) => {
  res.render('about', {
    title: 'About Us',
    description: 'Who we are: the clinic team behind the Clinic Health Blog.'
  });
});

module.exports = router;
