// Contact page: show the form (public) and save messages to MongoDB.
const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const Contact = require('../models/Contact');

// Validation rules.
// .bail() stops at the first problem so each field shows only one message.
const contactRules = [
  body('name').trim().notEmpty().withMessage('Full name is required.').bail()
    .isLength({ max: 100 }).withMessage('Name must be 100 characters or fewer.'),
  body('email').trim().notEmpty().withMessage('Email is required.').bail()
    .isEmail().withMessage('Please enter a valid email address.'),
  body('subject').trim().notEmpty().withMessage('Subject is required.').bail()
    .isLength({ max: 150 }).withMessage('Subject must be 150 characters or fewer.'),
  body('message').trim().notEmpty().withMessage('Message is required.').bail()
    .isLength({ min: 10 }).withMessage('Message must be at least 10 characters.')
];

// Render the contact view (errors is an object keyed by field name)
function renderContact(res, { errors = {}, values = {}, status = 200 } = {}) {
  res.status(status).render('contact', {
    title: 'Contact Us',
    description: 'Send a message to Willow Creek Clinic.',
    errors,
    values
  });
}

// GET /contact: show the empty form
router.get('/', (req, res) => {
  renderContact(res);
});

// POST /contact: validate, save, then redirect with a success message
router.post('/', contactRules, async (req, res, next) => {
  const result = validationResult(req);
  if (!result.isEmpty()) {
    // Show the form again with the messages, keeping what the user typed
    return renderContact(res, {
      errors: result.mapped(),
      values: req.body,
      status: 422
    });
  }
  try {
    await Contact.create({
      name: req.body.name,
      email: req.body.email,
      subject: req.body.subject,
      message: req.body.message
    });
    req.flash('success', 'Thanks for your message! Our front desk will get back to you soon.');
    res.redirect('/contact');
  } catch (err) {
    next(err);
  }
});

module.exports = router;