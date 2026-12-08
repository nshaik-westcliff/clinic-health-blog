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
