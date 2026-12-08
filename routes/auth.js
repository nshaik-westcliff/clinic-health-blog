// Authentication: combined login/sign-up page, plus the POST handlers.
const express = require('express');
const router = express.Router();
const passport = require('passport');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const { firstName } = require('../utils/format'); // skips titles like "Dr." / "Nurse"

// Validation rules for the Sign Up form
const signupRules = [
  body('fullName').trim().notEmpty().withMessage('Full name is required.'),
  body('email').trim().isEmail().withMessage('A valid email is required.'),
  body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters.'),
  body('confirmPassword').custom((value, { req }) => value === req.body.password)
    .withMessage('Passwords do not match.'),
  // The staff code lives in .env — it is checked on the server only.
  // Fail closed: if STAFF_CODE is not configured, nobody can sign up
  // (otherwise a missing env var + missing field would compare undefined === undefined).
  body('staffCode').custom((value) => {
    if (!process.env.STAFF_CODE) {
      throw new Error('Sign-up is currently disabled. Contact the administrator.');
    }
    if (!value || value !== process.env.STAFF_CODE) {
      throw new Error('Invalid staff registration code.');
    }
    return true;
  })
];

// GET /login — one page with both the Sign In and Sign Up cards
router.get('/login', (req, res) => {
  res.render('login', { title: 'Staff Login', errors: [], values: {} });
});

// POST /login — Passport checks the email + password against the database.
// On failure it flashes the reason and sends the user back to /login.
router.post(
  '/login',
  passport.authenticate('local', {
    failureRedirect: '/login',
    failureFlash: 'Wrong email or password. Please try again.',
    keepSessionInfo: true // keep the "return to" URL saved by connect-ensure-login
  }),
  (req, res) => {
    // connect-ensure-login saved the page the user originally wanted (if any)
    const returnTo = req.session.returnTo || '/';
    delete req.session.returnTo;
    req.flash('success', `Welcome back, ${firstName(req.user.fullName)}!`);
    res.redirect(returnTo);
  }
);

// POST /signup — validate, check the staff code, then create the account.
// We do NOT use User.register() here: it calls save() with a callback,
// which Mongoose 9 no longer allows. Instead we do the same steps with await.
router.post('/signup', signupRules, async (req, res, next) => {
  const errors = validationResult(req);
  // Values to refill the form with (never send passwords back to the page)
  const values = { fullName: req.body.fullName, email: req.body.email };

  if (!errors.isEmpty()) {
    return res.status(422).render('login', { title: 'Staff Login', errors: errors.array(), values });
  }

  try {
    const user = new User({ fullName: req.body.fullName, email: req.body.email });
    await user.setPassword(req.body.password); // stores a salt + pbkdf2 hash, never the password
    await user.save();

    // Log the new user in right away
    req.login(user, (loginErr) => {
      if (loginErr) return next(loginErr);
      req.flash('success', `Welcome, ${firstName(user.fullName)}! Your account is ready.`);
      res.redirect('/');
    });
  } catch (err) {
    // 11000 = MongoDB duplicate key (the email is already taken)
    const message = err.code === 11000
      ? 'An account with this email already exists.'
      : err.message;
    res.status(422).render('login', { title: 'Staff Login', errors: [{ msg: message }], values });
  }
});

// POST /logout — end the login, destroy the session, remove the cookie
router.post('/logout', (req, res, next) => {
  // Newer Passport versions require a callback here
  req.logout((err) => {
    if (err) return next(err);
    req.session.destroy(() => {
      res.clearCookie('connect.sid'); // the session cookie name used by express-session
      res.redirect('/');
    });
  });
});

module.exports = router;
