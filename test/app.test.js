// Unit / route tests. Run with: npm test
// (app.js exports the Express app without starting a server, so supertest
//  can send fake requests to it. MongoDB must be running for the page tests.)
const request = require('supertest');
const { expect } = require('chai');
const mongoose = require('mongoose');
const app = require('../app');
const Post = require('../models/Post');
const User = require('../models/User');

describe('Clinic Health Blog', function () {
  // The first request is slow (database connect + view compile), so allow 10s
  this.timeout(10000);

  // Give MongoDB time to connect before the first test
  before(async function () {
    this.timeout(15000);
    await mongoose.connection.asPromise();
  });

  // Close the database connection so mocha can finish cleanly
  after(async function () {
    await mongoose.disconnect();
  });

  describe('Pages', function () {
    it('GET / returns 200', async function () {
      const res = await request(app).get('/');
      expect(res.status).to.equal(200);
    });

    it('GET /blog returns 200', async function () {
      const res = await request(app).get('/blog');
      expect(res.status).to.equal(200);
    });

    it('GET /posts/<invalid id> returns 404', async function () {
      const res = await request(app).get('/posts/not-a-real-id');
      expect(res.status).to.equal(404);
    });

    it('GET /posts/new redirects to /login when logged out', async function () {
      const res = await request(app).get('/posts/new');
      expect(res.status).to.equal(302);
      expect(res.headers.location).to.include('/login');
    });

    it('GET /about returns 200', async function () {
      const res = await request(app).get('/about');
      expect(res.status).to.equal(200);
    });

    it('GET /blog?q=flu returns 200', async function () {
      const res = await request(app).get('/blog?q=flu');
      expect(res.status).to.equal(200);
    });
  });

  describe('Post model', function () {
    it('rejects an invalid category', async function () {
      const post = new Post({ title: 'Test', category: 'Not A Category', content: 'Hello world' });
      let err = null;
      try {
        await post.validate(); // validate without saving
      } catch (e) {
        err = e;
      }
      expect(err).to.exist;
      expect(err.errors.category).to.exist;
    });

    it('accepts an optional imageUrl', async function () {
      const post = new Post({
        title: 'Test',
        category: 'Health Tip',
        content: 'Hello world, enough content here.',
        imageUrl: '/images/posts/water.jpg'
      });
      await post.validate(); // should NOT throw
      expect(post.imageUrl).to.equal('/images/posts/water.jpg');
    });
  });

  describe('Edit/Delete authorization', function () {
    // One user owns a post; a second user (and a logged-out visitor) try to delete it
    const stamp = Date.now();
    const ownerEmail = `owner-${stamp}@example.com`;
    const otherEmail = `other-${stamp}@example.com`;
    const password = 'testpassword123';
    let post;

    before(async function () {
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

    after(async function () {
      await Post.deleteOne({ _id: post._id });
      await User.deleteMany({ email: { $in: [ownerEmail, otherEmail] } });
    });

    it('POST /posts/<id>/delete when logged out redirects to /login', async function () {
      const res = await request(app).post(`/posts/${post._id}/delete`);
      expect(res.status).to.equal(302);
      expect(res.headers.location).to.include('/login');
    });

    it("a different logged-in user gets 403 deleting someone else's post", async function () {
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
      expect(res.status).to.equal(403);
      // and the post is still there
      const stillThere = await Post.findById(post._id);
      expect(stillThere).to.exist;
    });
  });

  describe('Authentication', function () {
    // Unique email so repeated test runs never collide with real data
    const email = `test-user-${Date.now()}@example.com`;
    const password = 'testpassword123';

    // Remove the account this suite created
    after(async function () {
      await User.deleteOne({ email });
    });

    it('signs up successfully with the correct staff code', async function () {
      const res = await request(app).post('/signup').type('form').send({
        fullName: 'Test User',
        email,
        password,
        confirmPassword: password,
        staffCode: process.env.STAFF_CODE
      });
      expect(res.status).to.equal(302); // redirect home = success
      expect(res.headers.location).to.equal('/');
    });

    it('rejects signup with a wrong staff code', async function () {
      const res = await request(app).post('/signup').type('form').send({
        fullName: 'Another User',
        email: `wrong-code-${email}`,
        password,
        confirmPassword: password,
        staffCode: 'DEFINITELY-WRONG'
      });
      expect(res.status).to.equal(422);
      expect(res.text).to.include('Invalid staff registration code.');
    });

    it('logs in with the new account', async function () {
      const res = await request(app).post('/login').type('form').send({ email, password });
      expect(res.status).to.equal(302);
      expect(res.headers.location).to.equal('/'); // a failed login would go to /login
    });
  });

  describe('API', function () {
    it('GET /api/posts returns JSON with a posts array', async function () {
      const res = await request(app).get('/api/posts');
      expect(res.status).to.equal(200);
      expect(res.headers['content-type']).to.include('application/json');
      expect(res.body.posts).to.be.an('array');
      expect(res.body).to.have.property('hasMore');
    });
  });
});
