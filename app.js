// Load settings from .env
require('dotenv').config();

// Connect to the database
const connectDB = require('./config/db');
connectDB();

// Create the Express app
const express = require('express');
const app = express();

// Home route (test)
app.get('/', (req, res) => {
  res.send('Clinic Health Blog is running');
});

// Start the server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});