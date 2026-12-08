# Clinic Health Blog

A blog for our clinic where staff post health tips and announcements, and
visitors can read them. Built for WEB 802 (Module 3 project).

## Features

- **Home page** — latest 6 posts as cards, with a category filter
  (All | Health Tips | Announcements)
- **Blog page** — all posts, newest first, same cards and filter
- **Read More page** — full post with breadcrumb, date, and author;
  styled 404 page for bad links
- **Ajax "Load More"** — home and blog fetch the next 6 posts as JSON
  (jQuery `$.getJSON`) without reloading the page
- **Staff login / sign-up** — one "Staff Access" page with Sign In and
  Sign Up cards; sign-up requires a staff registration code and is
  validated on the server with express-validator
- **New Post form** — staff only (logged-out users are sent to /login),
  validated on the server, flash message on success
- **Sessions & cookies** — express-session stored in MongoDB
  (connect-mongo); httpOnly cookie that lasts 1 day
- **Progressive Web App** — manifest + service worker; shows an offline
  page when there is no network, and the site can be installed
- **HTTPS** — runs over HTTPS when self-signed certificates are present
  (falls back to plain HTTP otherwise)
- **Unit tests** — mocha + chai + supertest

## Tech stack

Node.js, Express 5, Pug, MongoDB + Mongoose, Passport
(passport-local-mongoose), Bootstrap 4, jQuery, SASS.

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create your environment file by copying the example and filling in values:

   ```bash
   cp .env.example .env
   ```

   | Variable | What it is |
   | --- | --- |
   | `PORT` | HTTP port (default 3000) |
   | `HTTPS_PORT` | HTTPS port, used only when certificates exist (default 3443) |
   | `MONGODB_URI` | MongoDB connection string |
   | `SESSION_SECRET` | long random string that signs the session cookie |
   | `STAFF_CODE` | code staff must enter on the Sign Up form |

   Never commit `.env` — it is in `.gitignore`.

3. Make sure MongoDB is running (local `mongod` or an Atlas URI in `MONGODB_URI`).

4. Start the app in development (auto-restarts on changes):

   ```bash
   npm run dev
   ```

5. In a second terminal, compile the SASS styles (watches for changes):

   ```bash
   npm run scss
   ```

6. Run the tests (MongoDB must be running):

   ```bash
   npm test
   ```

Open http://localhost:3000 in the browser.

## HTTPS setup (optional)

The app automatically uses HTTPS when it finds `certs/key.pem` and
`certs/cert.pem` (the `certs/` folder is git-ignored). Create a
self-signed certificate with:

```bash
mkdir certs
openssl req -x509 -newkey rsa:2048 -nodes -days 365 \
  -keyout certs/key.pem -out certs/cert.pem \
  -subj "/CN=localhost"
```

Then `npm run dev` and open https://localhost:3443 (the browser will warn
about the self-signed certificate — that is expected in development).
Without the certificates the app simply runs on plain HTTP.

## Note on password hashing

Our proposal said bcrypt, but authentication is implemented with
**Passport + passport-local-mongoose**, which salts and hashes passwords
with Node's built-in **pbkdf2** algorithm. The security idea is the same
(only a salted hash is stored, never the password); passport-local-mongoose
just bundles the hashing, login strategy, and session serialization in one
well-tested package, so we did not need bcrypt separately.
