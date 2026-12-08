// Load settings from .env
require('dotenv').config();
const path = require('path');

// Connect to the database
const connectDB = require('./config/db');
connectDB();

// Models
const Post = require('./models/Post');

// Create the Express app
const express = require('express');
const app = express();

// Pug views
app.set('view engine', 'pug');
app.set('views', path.join(__dirname, 'views'));

// Static files: our CSS/JS, plus Bootstrap and jQuery from node_modules
app.use(express.static(path.join(__dirname, 'public')));
app.use('/vendor/bootstrap', express.static(path.join(__dirname, 'node_modules/bootstrap/dist')));
app.use('/vendor/jquery', express.static(path.join(__dirname, 'node_modules/jquery/dist')));

// Home page: latest posts, with optional category filter
app.get('/', async (req, res) => {
  const categories = ['Health Tip', 'Announcement'];
  const category = categories.includes(req.query.category) ? req.query.category : null;
  const filter = category ? { category } : {};

  const posts = await Post.find(filter).sort({ createdAt: -1 }).limit(6);
  res.render('index', { title: 'Home', posts, category });
});

// Start the server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});