// Post pages: New Post, Edit, Delete (staff only) and the public "Read More" page.
const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const { body, validationResult } = require('express-validator');
const { ensureLoggedIn } = require('connect-ensure-login');
const Post = require('../models/Post');
const { postImage } = require('../config/upload');

const CATEGORIES = ['Health Tip', 'Announcement'];

// Validation rules shared by New Post and Edit Post
const postRules = [
  body('title').trim().notEmpty().withMessage('Title is required.')
    .isLength({ max: 150 }).withMessage('Title must be 150 characters or fewer.'),
  body('category').isIn(CATEGORIES).withMessage('Category must be Health Tip or Announcement.'),
  body('content').trim().notEmpty().withMessage('Content is required.')
    .isLength({ min: 20 }).withMessage('Content must be at least 20 characters.')
];

// Collect express-validator errors + any upload error into one list
function allErrors(req) {
  const errors = validationResult(req).array();
  if (req.fileError) errors.push({ msg: req.fileError });
  return errors;
}

// Render the shared form view (used for both New and Edit)
function renderForm(res, { heading, action, values, errors, currentImage, status }) {
  res.status(status || 200).render('post-form', {
    title: heading,
    description: 'Staff area: write or edit a clinic blog post.',
    heading, action, values, errors, currentImage,
    categories: CATEGORIES
  });
}

// Load a post and check the logged-in user is its author.
// Sends 404/403 itself and returns null when the request should stop.
async function loadOwnPost(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    res.status(404).render('404', { title: 'Post Not Found' });
    return null;
  }
  const post = await Post.findById(req.params.id);
  if (!post) {
    res.status(404).render('404', { title: 'Post Not Found' });
    return null;
  }
  // Only the author may edit/delete (compare ObjectIds as strings)
  if (!post.author || post.author.toString() !== req.user._id.toString()) {
    res.status(403).render('403', { title: 'Not Allowed' });
    return null;
  }
  return post;
}

// ---------- New Post ----------

// GET /posts/new — show the empty form (logged-out users go to /login)
router.get('/new', ensureLoggedIn('/login'), (req, res) => {
  renderForm(res, { heading: 'Write a New Post', action: '/posts/new', values: {}, errors: [] });
});

// POST /posts/new — validate (and accept an optional image), save, redirect
router.post('/new', ensureLoggedIn('/login'), postImage, postRules, async (req, res, next) => {
  const errors = allErrors(req);
  if (errors.length) {
    return renderForm(res, {
      heading: 'Write a New Post', action: '/posts/new',
      values: req.body, errors, status: 422
    });
  }
  try {
    const post = await Post.create({
      title: req.body.title,
      category: req.body.category,
      content: req.body.content,
      imageUrl: req.file ? `/uploads/${req.file.filename}` : undefined,
      author: req.user._id // the logged-in staff member
    });
    req.flash('success', 'Post published successfully!');
    res.redirect(`/posts/${post._id}`);
  } catch (err) {
    next(err);
  }
});

// ---------- Edit Post (author only) ----------

// GET /posts/:id/edit — form pre-filled with the current values
router.get('/:id/edit', ensureLoggedIn('/login'), async (req, res, next) => {
  try {
    const post = await loadOwnPost(req, res);
    if (!post) return;
    renderForm(res, {
      heading: 'Edit Post', action: `/posts/${post._id}/edit`,
      values: { title: post.title, category: post.category, content: post.content },
      currentImage: post.imageUrl, errors: []
    });
  } catch (err) {
    next(err);
  }
});

// POST /posts/:id/edit — same validation as New Post
router.post('/:id/edit', ensureLoggedIn('/login'), postImage, postRules, async (req, res, next) => {
  try {
    const post = await loadOwnPost(req, res);
    if (!post) return;
    const errors = allErrors(req);
    if (errors.length) {
      return renderForm(res, {
        heading: 'Edit Post', action: `/posts/${post._id}/edit`,
        values: req.body, currentImage: post.imageUrl, errors, status: 422
      });
    }
    post.title = req.body.title;
    post.category = req.body.category;
    post.content = req.body.content;
    if (req.file) post.imageUrl = `/uploads/${req.file.filename}`; // new image replaces the old link
    await post.save();
    req.flash('success', 'Post updated.');
    res.redirect(`/posts/${post._id}`);
  } catch (err) {
    next(err);
  }
});

// ---------- Delete Post (author only) ----------

// POST /posts/:id/delete — confirmed by a Bootstrap modal on the post page
router.post('/:id/delete', ensureLoggedIn('/login'), async (req, res, next) => {
  try {
    const post = await loadOwnPost(req, res);
    if (!post) return;
    await post.deleteOne();
    req.flash('success', 'Post deleted.');
    res.redirect('/blog');
  } catch (err) {
    next(err);
  }
});

// ---------- Read More (public) ----------

// GET /posts/:id — one full post + up to 3 related posts from the same category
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
    const related = await Post.find({ category: post.category, _id: { $ne: post._id } })
      .sort({ createdAt: -1 })
      .limit(3)
      .populate('author', 'fullName');
    res.render('post', {
      title: post.title,
      description: post.content.substring(0, 150),
      post, related
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
