// Load settings from .env
require('dotenv').config();
const path = require('path');

// Connect to the database
const connectDB = require('./config/db');
connectDB();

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

// Home route (test)
app.get('/', (req, res) => {
  res.render('index', { title: 'Home' });
});

// Start the server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});