// Book Appointment page: show the form (public), save requests to MongoDB,
// and a staff-only list of all requests at /appointments/admin.
const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const { ensureLoggedIn } = require('connect-ensure-login');
const Appointment = require('../models/Appointment');

// Clinic hours: Mon-Fri 8:00 am - 6:00 pm, Sat 9:00 am - 1:00 pm, closed Sunday.
// Each slot is the visit's start time, so the last one is an hour before closing.
const WEEKDAY_SLOTS = [
  '8:00 AM', '9:00 AM', '10:00 AM', '11:00 AM', '12:00 PM',
  '1:00 PM', '2:00 PM', '3:00 PM', '4:00 PM', '5:00 PM'
];
const SATURDAY_SLOTS = ['9:00 AM', '10:00 AM', '11:00 AM', '12:00 PM'];

// Parse the <input type="date"> value ("YYYY-MM-DD") as a LOCAL date.
// new Date('2026-12-21') would be UTC midnight, which can land on the
// wrong weekday in our timezone. Returns null for anything invalid.
function parseLocalDate(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || '');
  if (!m) return null;
  const date = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  // JS rolls impossible dates over (Feb 31 -> Mar 3); treat those as invalid
  if (date.getDate() !== Number(m[3])) return null;
  return date;
}

// Validation rules.
// .bail() stops at the first problem so each field shows only one message.
const appointmentRules = [
  body('name').trim().notEmpty().withMessage('Full name is required.').bail()
    .isLength({ max: 100 }).withMessage('Name must be 100 characters or fewer.'),
  body('email').trim().notEmpty().withMessage('Email is required.').bail()
    .isEmail().withMessage('Please enter a valid email address.'),
  body('phone').trim().notEmpty().withMessage('Phone number is required.').bail()
    .matches(/^\+?[\d\s().-]{7,20}$/).withMessage('Please enter a valid phone number.'),
  body('date').trim().notEmpty().withMessage('Preferred date is required.').bail()
    .custom((value) => {
      const date = parseLocalDate(value);
      if (!date) throw new Error('Please enter a valid date.');
      const today = new Date();
      today.setHours(0, 0, 0, 0); // compare whole days, so "today" still counts
      if (date < today) throw new Error('The date cannot be in the past.');
      if (date.getDay() === 0) throw new Error('The clinic is closed on Sundays. Please pick Monday to Saturday.');
      return true;
    }),
  body('timeSlot').trim().notEmpty().withMessage('Time slot is required.').bail()
    .isIn(WEEKDAY_SLOTS).withMessage('Please choose a time slot from the list.').bail()
    .custom((value, { req }) => {
      const date = parseLocalDate(req.body.date);
      if (!date || date.getDay() === 0) return true; // the date rule already reports those
      const openSlots = date.getDay() === 6 ? SATURDAY_SLOTS : WEEKDAY_SLOTS;
      if (!openSlots.includes(value)) {
        throw new Error('On Saturdays we are open 9:00 am to 1:00 pm. Please pick a morning slot.');
      }
      return true;
    }),
  body('reason').trim().notEmpty().withMessage('Reason for visit is required.').bail()
    .isLength({ max: 500 }).withMessage('Reason must be 500 characters or fewer.')
];

// Render the form view (errors is an object keyed by field name)
function renderAppointments(res, { errors = {}, values = {}, status = 200 } = {}) {
  res.status(status).render('appointments', {
    title: 'Book Appointment',
    description: 'Request a visit at Willow Creek Clinic.',
    errors,
    values,
    timeSlots: WEEKDAY_SLOTS
  });
}

// GET /appointments: show the empty form
router.get('/', (req, res) => {
  renderAppointments(res);
});

// GET /appointments/admin: staff-only table of every request, newest first
// (must be declared before any parameterized routes, like routes/posts.js does)
router.get('/admin', ensureLoggedIn('/login'), async (req, res, next) => {
  try {
    const appointments = await Appointment.find().sort({ createdAt: -1 });
    res.render('appointments-admin', {
      title: 'Appointment Requests',
      description: 'Staff area: all appointment requests.',
      appointments
    });
  } catch (err) {
    next(err);
  }
});

// POST /appointments: validate, save, then show a confirmation page
router.post('/', appointmentRules, async (req, res, next) => {
  const result = validationResult(req);
  if (!result.isEmpty()) {
    // Show the form again with the messages, keeping what the user typed
    return renderAppointments(res, {
      errors: result.mapped(),
      values: req.body,
      status: 422
    });
  }
  try {
    const appointment = await Appointment.create({
      name: req.body.name,
      email: req.body.email,
      phone: req.body.phone,
      date: parseLocalDate(req.body.date),
      timeSlot: req.body.timeSlot,
      reason: req.body.reason
    });
    res.render('appointment-confirmation', {
      title: 'Appointment Requested',
      description: 'Your appointment request was received.',
      appointment
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
