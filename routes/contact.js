const express = require('express');

const router = express.Router();

// GET /contact - show the contact page and form
router.get('/', (req, res) => {
  res.render('contact', {
    title: 'Contact Us',
    errors: {},
    values: {}
  });
});

// POST /contact (saving + validation)

module.exports = router;
