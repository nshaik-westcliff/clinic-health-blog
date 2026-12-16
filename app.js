// Clinic Health Blog — main application file.
// Sets up Express, the database, sessions + Passport login, and the routes.

// Load settings from .env
require('dotenv').config();
const path = require('path');
const fs = require('fs');
const http = require('http');
const https = require('https');

// Connect to the database
const connectDB = require('./config/db');
connectDB();

// Create the Express app
const express = require('express');
const app = express();

// Pug views
app.set('view engine', 'pug');
app.set('views', path.join(__dirname, 'views'));

// Read HTML form bodies (needed for login/signup/new-post POSTs)
app.use(express.urlencoded({ extended: false }));

// Static files: our CSS/JS, plus Bootstrap and jQuery from node_modules
app.use(express.static(path.join(__dirname, 'public')));
app.use('/vendor/bootstrap', express.static(path.join(__dirname, 'node_modules/bootstrap/dist')));
app.use('/vendor/jquery', express.static(path.join(__dirname, 'node_modules/jquery/dist')));

// ---- Sessions (stored in MongoDB so logins survive a server restart) ----
const session = require('express-session');
const { MongoStore } = require('connect-mongo'); // this package exports MongoStore by name

// Kept on app.locals so the Jest tests can close it (it holds its own DB client)
const sessionStore = MongoStore.create({ mongoUrl: process.env.MONGODB_URI });
app.locals.sessionStore = sessionStore;

app.use(
  session({
    secret: process.env.SESSION_SECRET, // random string from .env, never in code
    resave: false,
    saveUninitialized: false, // only create a session once someone logs in
    store: sessionStore,
    cookie: {
      httpOnly: true, // JavaScript in the browser cannot read the cookie
      maxAge: 1000 * 60 * 60 * 24 // 1 day
    }
  })
);

// ---- Passport (login) and flash messages ----
const passport = require('./config/passport');
const flash = require('connect-flash');

app.use(passport.initialize());
app.use(passport.session()); // reads the user from the session on every request
app.use(flash());

// Make the logged-in user, flash messages, and formatting helpers
// (reading time, dates, first names) available to every Pug view
const format = require('./utils/format');
app.use((req, res, next) => {
  res.locals.user = req.user || null;
  res.locals.successMessages = req.flash('success');
  res.locals.errorMessages = req.flash('error');
  res.locals.readingTime = format.readingTime;
  res.locals.formatDate = format.formatDate;
  res.locals.firstName = format.firstName;
  next();
});

// ---- Routes (kept in their own files to keep app.js small) ----
app.use('/', require('./routes/index'));   // home + blog pages
app.use('/', require('./routes/auth'));    // login / signup / logout
app.use('/posts', require('./routes/posts')); // new post + read-more page
app.use('/api', require('./routes/api'));  // JSON endpoints for Ajax
app.use('/contact', require('./routes/contact')); // contact page
app.use('/appointments', require('./routes/appointments')); // book appointment + staff list

// ---- 404 and error handling ----
// Anything that reached this point matched no route above
app.use((req, res) => {
  res.status(404).render('404', { title: 'Page Not Found' });
});

// Basic error handler: log the problem, show a friendly page
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).render('error', { title: 'Server Error' });
});

// ---- Start the server (only when run directly, not when required by tests) ----
if (require.main === module) {
  const PORT = process.env.PORT || 3000;
  const keyPath = path.join(__dirname, 'certs', 'key.pem');
  const certPath = path.join(__dirname, 'certs', 'cert.pem');

  if (fs.existsSync(keyPath) && fs.existsSync(certPath)) {
    // HTTPS when self-signed certificates are present (see README)
    const HTTPS_PORT = process.env.HTTPS_PORT || 3443;
    const options = { key: fs.readFileSync(keyPath), cert: fs.readFileSync(certPath) };
    https.createServer(options, app).listen(HTTPS_PORT, () => {
      console.log(`HTTPS server running on https://localhost:${HTTPS_PORT}`);
    });
  } else {
    // No certificates — fall back to plain HTTP so the app still runs
    http.createServer(app).listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  }
}

// Export the app so the tests can use it with supertest
module.exports = app;
