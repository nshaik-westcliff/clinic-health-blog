// Post pages: the "New Post" form (staff only) and the "Read More" detail page.
const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const { body, validationResult } = require('express-validator');
const { ensureLoggedIn } = require('connect-ensure-login');
const Post = require('../models/Post');

const CATEGORIES = ['Health Tip', 'Announcement'];

// Validation rules for the New Post form (run on the server, never trust the browser)
const postRules = [
  body('title').trim().notEmpty().withMessage('Title is required.')
    .isLength({ max: 150 }).withMessage('Title must be 150 characters or fewer.'),
  body('category').isIn(CATEGORIES).withMessage('Category must be Health Tip or Announcement.'),
  body('content').trim().notEmpty().withMessage('Content is required.')
    .isLength({ min: 20 }).withMessage('Content must be at least 20 characters.')
];

// GET /posts/new — show the form. ensureLoggedIn sends logged-out users to /login
// (and remembers this page so they come back after logging in).
router.get('/new', ensureLoggedIn('/login'), (req, res) => {
  res.render('new-post', { title: 'New Post', categories: CATEGORIES, errors: [], values: {} });
});

// POST /posts/new — validate, save, then redirect to the new post's page
router.post('/new', ensureLoggedIn('/login'), postRules, async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    // Re-show the form with the error messages and the values the user typed
    return res.status(422).render('new-post', {
      title: 'New Post',
      categories: CATEGORIES,
      errors: errors.array(),
      values: req.body
    });
  }
  try {
    const post = await Post.create({
      title: req.body.title,
      category: req.body.category,
      content: req.body.content,
      author: req.user._id // the logged-in staff member
    });
    req.flash('success', 'Post published successfully!');
    res.redirect(`/posts/${post._id}`);
  } catch (err) {
    next(err);
  }
});

// GET /posts/:id — the "Read More" page for one post
router.get('/:id', async (req, res, next) => {
  try {
    // Reject ids that are not even shaped like a MongoDB ObjectId
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).render('404', { title: 'Post Not Found' });
    }
    // populate() swaps the author id for the actual user document (we only need the name)
    const post = await Post.findById(req.params.id).populate('author', 'fullName');
    if (!post) {
      return res.status(404).render('404', { title: 'Post Not Found' });
    }
    res.render('post', { title: post.title, post });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
