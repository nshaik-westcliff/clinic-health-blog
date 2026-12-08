// Passport setup: tells Passport how to check a login and how to
// store/restore the logged-in user in the session cookie.
const passport = require('passport');
const User = require('../models/User');

// passport-local-mongoose gives us a ready-made local strategy
// (it compares the password against the stored hash).
passport.use(User.createStrategy());

// What goes INTO the session (just the user id) ...
passport.serializeUser(User.serializeUser());
// ... and how to load the full user back OUT of the session on each request.
passport.deserializeUser(User.deserializeUser());

module.exports = passport;
