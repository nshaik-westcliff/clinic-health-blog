// Unit / route tests with Jest + SuperTest. Run with: npm test
// (app.js exports the Express app without starting a server, so SuperTest
//  can send fake requests to it. MongoDB must be running for the page tests.)

// Jest's sandbox cannot run the dynamic import('os') the MongoDB driver uses
// to load its runtime adapter; the driver then silently sends empty client
// metadata and the server refuses the connection ("Missing required
// sub-document 'driver'"). Mocking that one module to use require('os')
// keeps the app code unchanged. (jest.mock is hoisted above the requires.)
jest.mock('mongodb/lib/runtime_adapters', () => ({
  ALLOWED_DRIVER_REQUIRE_PROPERTY_NAME: 'allowedDriverRequire',
  resolveRuntimeAdapters: async () => ({ os: require('os') })
}));

const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../app');
const Post = require('../models/Post');
const User = require('../models/User');
const Contact = require('../models/Contact');
const Appointment = require('../models/Appointment');

// The first request is slow (database connect + view compile), so allow 15s
jest.setTimeout(15000);

describe('Clinic Health Blog', () => {
  // Give MongoDB time to connect before the first test
  beforeAll(async () => {
    await mongoose.connection.asPromise();
  });

  // Close every open connection so Jest can exit cleanly:
  // the session store holds its own MongoDB client, then Mongoose itself.
  afterAll(async () => {
    await app.locals.sessionStore.close();
    await mongoose.disconnect();
  });

  describe('Pages', () => {
    test('GET / returns 200', async () => {
      const res = await request(app).get('/');
      expect(res.status).toBe(200);
    });

    test('GET /blog returns 200', async () => {
      const res = await request(app).get('/blog');
      expect(res.status).toBe(200);
    });

    test('GET /posts/<invalid id> returns 404', async () => {
      const res = await request(app).get('/posts/not-a-real-id');
      expect(res.status).toBe(404);
    });

    test('GET /posts/new redirects to /login when logged out', async () => {
      const res = await request(app).get('/posts/new');
      expect(res.status).toBe(302);
      expect(res.headers.location).toContain('/login');
    });

    test('GET /about returns 200', async () => {
      const res = await request(app).get('/about');
      expect(res.status).toBe(200);
    });

    test('GET /blog?q=flu returns 200', async () => {
      const res = await request(app).get('/blog?q=flu');
      expect(res.status).toBe(200);
    });
  });

  describe('Post model', () => {
    test('rejects an invalid category', async () => {
      const post = new Post({ title: 'Test', category: 'Not A Category', content: 'Hello world' });
      let err = null;
      try {
        await post.validate(); // validate without saving
      } catch (e) {
        err = e;
      }
      expect(err).not.toBeNull();
      expect(err.errors.category).toBeDefined();
    });

    test('accepts an optional imageUrl', async () => {
      const post = new Post({
        title: 'Test',
        category: 'Health Tip',
        content: 'Hello world, enough content here.',
        imageUrl: '/images/posts/water.jpg'
      });
      await post.validate(); // should NOT throw
      expect(post.imageUrl).toBe('/images/posts/water.jpg');
    });
  });

  describe('Edit/Delete authorization', () => {
    // One user owns a post; a second user (and a logged-out visitor) try to delete it
    const stamp = Date.now();
    const ownerEmail = `owner-${stamp}@example.com`;
    const otherEmail = `other-${stamp}@example.com`;
    const password = 'testpassword123';
    let post;

    beforeAll(async () => {
      const owner = new User({ fullName: 'Owner User', email: ownerEmail });
      await owner.setPassword(password);
      await owner.save();
      post = await Post.create({
        title: `Protected post ${stamp}`,
        category: 'Health Tip',
        content: 'This post belongs to the owner user and must not be deletable by others.',
        author: owner._id
      });
    });

    afterAll(async () => {
      await Post.deleteOne({ _id: post._id });
      await User.deleteMany({ email: { $in: [ownerEmail, otherEmail] } });
    });

    test('POST /posts/<id>/delete when logged out redirects to /login', async () => {
      const res = await request(app).post(`/posts/${post._id}/delete`);
      expect(res.status).toBe(302);
      expect(res.headers.location).toContain('/login');
    });

    test("a different logged-in user gets 403 deleting someone else's post", async () => {
      // agent keeps the session cookie between requests
      const agent = request.agent(app);
      await agent.post('/signup').type('form').send({
        fullName: 'Other User',
        email: otherEmail,
        password,
        confirmPassword: password,
        staffCode: process.env.STAFF_CODE
      });
      const res = await agent.post(`/posts/${post._id}/delete`);
      expect(res.status).toBe(403);
      // and the post is still there
      const stillThere = await Post.findById(post._id);
      expect(stillThere).not.toBeNull();
    });
  });

  describe('Authentication', () => {
    // Unique email so repeated test runs never collide with real data
    const email = `test-user-${Date.now()}@example.com`;
    const password = 'testpassword123';

    // Remove the account this suite created
    afterAll(async () => {
      await User.deleteOne({ email });
    });

    test('signs up successfully with the correct staff code', async () => {
      const res = await request(app).post('/signup').type('form').send({
        fullName: 'Test User',
        email,
        password,
        confirmPassword: password,
        staffCode: process.env.STAFF_CODE
      });
      expect(res.status).toBe(302); // redirect home = success
      expect(res.headers.location).toBe('/');
    });

    test('rejects signup with a wrong staff code', async () => {
      const res = await request(app).post('/signup').type('form').send({
        fullName: 'Another User',
        email: `wrong-code-${email}`,
        password,
        confirmPassword: password,
        staffCode: 'DEFINITELY-WRONG'
      });
      expect(res.status).toBe(422);
      expect(res.text).toContain('Invalid staff registration code.');
    });

    test('logs in with the new account', async () => {
      const res = await request(app).post('/login').type('form').send({ email, password });
      expect(res.status).toBe(302);
      expect(res.headers.location).toBe('/'); // a failed login would go to /login
    });
  });

  describe('Contact model', () => {
    test('rejects a message with missing required fields', async () => {
      const message = new Contact({});
      let err = null;
      try {
        await message.validate(); // validate without saving
      } catch (e) {
        err = e;
      }
      expect(err).not.toBeNull();
      ['name', 'email', 'subject', 'message'].forEach((field) => {
        expect(err.errors[field]).toBeDefined();
      });
    });

    test('accepts a complete message and sets createdAt', async () => {
      const message = new Contact({
        name: 'Jane Doe',
        email: 'jane@example.com',
        subject: 'Appointment Question',
        message: 'Do you have any openings next week?'
      });
      await message.validate(); // should NOT throw
      expect(message.createdAt).toBeInstanceOf(Date);
    });
  });

  describe('Contact page', () => {
    // Unique email so repeated test runs never collide with real data
    const email = `contact-test-${Date.now()}@example.com`;
    const validForm = {
      name: 'Jane Doe',
      email,
      subject: 'Appointment Question',
      message: 'Do you have any openings next week?'
    };

    // Send the form like a browser does; pass an agent to keep the session cookie
    const submit = (data, agent = request(app)) =>
      agent.post('/contact').type('form').send(data);

    // Remove any messages these tests saved
    afterEach(async () => {
      await Contact.deleteMany({ email });
    });

    test('GET /contact returns 200 with the form fields', async () => {
      const res = await request(app).get('/contact');
      expect(res.status).toBe(200);
      expect(res.text).toContain('Send Us a Message');
      ['name', 'email', 'subject', 'message'].forEach((field) => {
        expect(res.text).toContain(`name="${field}"`);
      });
    });

    test('POST /contact with an empty form returns 422 and the required messages', async () => {
      const res = await submit({});
      expect(res.status).toBe(422);
      expect(res.text).toContain('Full name is required.');
      expect(res.text).toContain('Email is required.');
      expect(res.text).toContain('Subject is required.');
      expect(res.text).toContain('Message is required.');
    });

    test('rejects an invalid email', async () => {
      const res = await submit({ ...validForm, email: 'not-an-email' });
      expect(res.status).toBe(422);
      expect(res.text).toContain('Please enter a valid email address.');
    });

    test('rejects a message shorter than 10 characters', async () => {
      const res = await submit({ ...validForm, message: 'Too short' });
      expect(res.status).toBe(422);
      expect(res.text).toContain('Message must be at least 10 characters.');
    });

    test('keeps what the user typed when there are errors', async () => {
      const res = await submit({ ...validForm, email: 'not-an-email' });
      expect(res.text).toContain('Jane Doe');
      expect(res.text).toContain('Appointment Question');
    });

    test('escapes HTML in typed values', async () => {
      const res = await submit({ ...validForm, name: '<script>alert(1)</script>', email: 'bad' });
      expect(res.text).not.toContain('<script>alert(1)</script>');
    });

    test('does not save an invalid message', async () => {
      await submit({ ...validForm, message: 'Too short' });
      expect(await Contact.countDocuments({ email })).toBe(0);
    });

    test('saves a valid message and redirects to /contact', async () => {
      const res = await submit(validForm);
      expect(res.status).toBe(302);
      expect(res.headers.location).toBe('/contact');

      const saved = await Contact.findOne({ email });
      expect(saved).not.toBeNull();
      expect(saved.name).toBe('Jane Doe');
      expect(saved.subject).toBe('Appointment Question');
      expect(saved.message).toBe(validForm.message);
    });

    test('shows the success message after the redirect', async () => {
      const agent = request.agent(app); // keeps the session so the flash message survives
      await submit(validForm, agent);
      const page = await agent.get('/contact');
      expect(page.text).toContain('Thanks for your message');
    });

    test('trims spaces and lowercases the email before saving', async () => {
      await submit({ ...validForm, name: '  Jane Doe  ', email: `  ${email.toUpperCase()} ` });
      const saved = await Contact.findOne({ email });
      expect(saved).not.toBeNull();
      expect(saved.name).toBe('Jane Doe');
    });
  });

  describe('Appointments page', () => {
    // Unique email so repeated test runs never collide with real data
    const email = `appointment-test-${Date.now()}@example.com`;

    // Turn a Date into the "YYYY-MM-DD" string an <input type="date"> sends
    const toInputDate = (d) => {
      const pad = (n) => String(n).padStart(2, '0');
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    };

    // Dates relative to today so the tests keep working on any day:
    // next Monday is always in the future and never a Sunday.
    const nextMonday = new Date();
    nextMonday.setDate(nextMonday.getDate() + (((8 - nextMonday.getDay()) % 7) || 7));
    const nextSunday = new Date();
    nextSunday.setDate(nextSunday.getDate() + ((7 - nextSunday.getDay()) || 7));
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);

    const validForm = {
      name: 'Alex Johnson',
      email,
      phone: '(555) 123-4567',
      date: toInputDate(nextMonday),
      timeSlot: '10:00 AM',
      reason: 'Annual check-up and a question about flu shots.'
    };

    // Send the form like a browser does
    const submit = (data) => request(app).post('/appointments').type('form').send(data);

    // Remove any requests these tests saved
    afterEach(async () => {
      await Appointment.deleteMany({ email });
    });

    test('GET /appointments returns 200 with the form fields', async () => {
      const res = await request(app).get('/appointments');
      expect(res.status).toBe(200);
      ['name', 'email', 'phone', 'date', 'timeSlot', 'reason'].forEach((field) => {
        expect(res.text).toContain(`name="${field}"`);
      });
    });

    test('POST /appointments with an empty form returns 422 and the required messages', async () => {
      const res = await submit({});
      expect(res.status).toBe(422);
      expect(res.text).toContain('Full name is required.');
      expect(res.text).toContain('Email is required.');
      expect(res.text).toContain('Phone number is required.');
      expect(res.text).toContain('Preferred date is required.');
      expect(res.text).toContain('Time slot is required.');
      expect(res.text).toContain('Reason for visit is required.');
    });

    test('rejects a date in the past and does not save it', async () => {
      const res = await submit({ ...validForm, date: toInputDate(yesterday) });
      expect(res.status).toBe(422);
      expect(res.text).toContain('The date cannot be in the past.');
      expect(await Appointment.countDocuments({ email })).toBe(0);
    });

    test('rejects a Sunday (clinic closed)', async () => {
      const res = await submit({ ...validForm, date: toInputDate(nextSunday) });
      expect(res.status).toBe(422);
      expect(res.text).toContain('The clinic is closed on Sundays.');
      expect(await Appointment.countDocuments({ email })).toBe(0);
    });

    test('rejects an afternoon slot on a Saturday', async () => {
      const nextSaturday = new Date(nextSunday);
      nextSaturday.setDate(nextSunday.getDate() + 6); // Sunday + 6 days = Saturday
      const res = await submit({ ...validForm, date: toInputDate(nextSaturday), timeSlot: '3:00 PM' });
      expect(res.status).toBe(422);
      expect(res.text).toContain('On Saturdays we are open 9:00 am to 1:00 pm.');
    });

    test('keeps what the user typed when there are errors', async () => {
      const res = await submit({ ...validForm, email: 'not-an-email' });
      expect(res.status).toBe(422);
      expect(res.text).toContain('Alex Johnson');
      expect(res.text).toContain('(555) 123-4567');
    });

    test('saves a valid request and shows the confirmation page', async () => {
      const res = await submit(validForm);
      expect(res.status).toBe(200);
      expect(res.text).toContain('Thanks, Alex!');
      expect(res.text).toContain('10:00 AM');

      const saved = await Appointment.findOne({ email });
      expect(saved).not.toBeNull();
      expect(saved.name).toBe('Alex Johnson');
      expect(saved.timeSlot).toBe('10:00 AM');
      expect(saved.date.getDay()).toBe(1); // stored as the Monday that was picked
    });

    test('GET /appointments/admin redirects to /login when logged out', async () => {
      const res = await request(app).get('/appointments/admin');
      expect(res.status).toBe(302);
      expect(res.headers.location).toContain('/login');
    });
  });

  describe('API', () => {
    test('GET /api/posts returns JSON with a posts array', async () => {
      const res = await request(app).get('/api/posts');
      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('application/json');
      expect(Array.isArray(res.body.posts)).toBe(true);
      expect(res.body).toHaveProperty('hasMore');
    });
  });
});
