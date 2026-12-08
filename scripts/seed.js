// Seed script: creates 2 demo staff users and 12 realistic posts.
// Usage:
//   npm run seed            -> adds demo data, never deletes anything
//   npm run seed -- --reset -> clears ALL posts and users first, then seeds
// Passwords come from SEED_PASSWORD in .env (never hard-coded).
require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');
const Post = require('../models/Post');

const RESET = process.argv.includes('--reset');

// Demo staff accounts (passwords set below with setPassword — pbkdf2 hash, Mongoose-9 safe)
const USERS = [
  { fullName: 'Dr. Maya Lee', email: 'maya.lee@clinichealthblog.com' },
  { fullName: 'Nurse Sam Patel', email: 'sam.patel@clinichealthblog.com' }
];

// 12 posts: mix of Health Tips and Announcements, each 2–4 short paragraphs.
// "daysAgo" spreads the dates over the last 2 months.
// Medical content is general, non-diagnostic, and points readers to their doctor.
const POSTS = [
  {
    title: 'Why an Annual Check-up Is Worth Your Time',
    category: 'Health Tip',
    imageUrl: '/images/posts/doctor.jpg',
    daysAgo: 2,
    content:
`A yearly check-up gives your care team a chance to catch small problems before they become big ones. Blood pressure, weight trends and routine lab work tell a story that is easy to miss day to day.

It is also the best moment to update vaccinations, review any medicines you take, and ask the questions you have been putting off. Write them down before you come in — no question is too small.

If it has been more than a year since your last visit, call the front desk and we will find a time that works for you.`
  },
  {
    title: 'Flu Season Is Here: What a Flu Shot Does (and Doesn\'t) Do',
    category: 'Health Tip',
    imageUrl: '/images/posts/vaccine.jpg',
    daysAgo: 6,
    content:
`The flu vaccine teaches your immune system to recognize this season's most likely flu strains. It takes about two weeks to build protection, so earlier in the season is better.

A flu shot cannot give you the flu. Some people feel a sore arm or are a little tired for a day — that is the immune system doing its job, not an infection.

Most adults and children over six months can be vaccinated, but if you have had a serious reaction to a vaccine before, talk to your doctor first. Drop-in flu shots are available at the clinic on weekday mornings.`
  },
  {
    title: 'Building a Plate That Works for You',
    category: 'Health Tip',
    imageUrl: '/images/posts/healthy-food.jpg',
    daysAgo: 10,
    content:
`You do not need a complicated diet to eat well. A simple guide: fill half your plate with vegetables, a quarter with whole grains, and a quarter with a protein you enjoy.

Small swaps add up — water instead of sugary drinks, fruit instead of packaged snacks, and home cooking a few more nights a week.

If you have diabetes, kidney disease or another condition that affects what you can eat, ask your doctor or a dietitian before making big changes.`
  },
  {
    title: 'New Saturday Morning Hours Starting January',
    category: 'Announcement',
    imageUrl: '/images/posts/clinic-building.jpg',
    daysAgo: 13,
    content:
`Starting in January, the clinic will be open on Saturdays from 9:00am to 1:00pm for appointments and walk-in visits.

We added these hours because many of you asked for a time that does not conflict with work or school. Saturday slots can be booked online or by phone, just like weekday visits.

Our weekday schedule stays the same: Monday to Friday, 8:00am to 6:00pm.`
  },
  {
    title: 'Are You Drinking Enough Water?',
    category: 'Health Tip',
    imageUrl: '/images/posts/water.jpg',
    daysAgo: 17,
    content:
`Most adults do well with six to eight cups of fluid a day, and more in hot weather or during exercise. Thirst is a late signal — pale yellow urine is a better everyday guide.

Plain water is the best choice, but soups, fruit and unsweetened tea all count toward your total.

Some heart and kidney conditions change how much fluid is right for you, so if you have one of these, follow the plan you agreed with your doctor.`
  },
  {
    title: 'Better Sleep Starts Before Bedtime',
    category: 'Health Tip',
    imageUrl: '/images/posts/sleep.jpg',
    daysAgo: 21,
    content:
`Good sleep is built during the day: regular wake-up times, daylight in the morning, and caffeine only before mid-afternoon all make falling asleep easier.

In the evening, dim the lights and put screens away 30–60 minutes before bed. A cool, dark, quiet room helps your body stay asleep.

If you snore loudly, wake up gasping, or feel exhausted despite a full night in bed, mention it at your next visit — these can be signs of a treatable sleep problem.`
  },
  {
    title: 'Caring for a Cold at Home',
    category: 'Health Tip',
    imageUrl: '/images/posts/rest.jpg',
    daysAgo: 26,
    content:
`Most colds get better on their own in about a week. Rest, fluids and time are still the best treatment — antibiotics do not help against cold viruses.

Warm drinks, saline nose spray and honey (for adults and children over one year) can ease symptoms while your body does the work.

See a doctor if you have trouble breathing, a fever that will not come down, symptoms lasting more than ten days, or you are worried — trust your instincts.`
  },
  {
    title: 'Flu Vaccination Clinic: Walk-ins Welcome This Month',
    category: 'Announcement',
    imageUrl: '/images/posts/pharmacy.jpg',
    daysAgo: 31,
    content:
`Our nurse-led vaccination clinic runs every weekday this month from 9:00am to 12:00pm. No appointment is needed — just bring your ID and insurance card if you have one.

Flu shots are free for patients of the clinic. If you are not sure whether the vaccine is right for you, our nurses are happy to answer questions before you decide.`
  },
  {
    title: 'Getting Started with Exercise When You\'re Out of Practice',
    category: 'Health Tip',
    imageUrl: '/images/posts/exercise.jpg',
    daysAgo: 36,
    content:
`The hardest part of exercise is starting. Aim for something small you can repeat — a 15-minute walk most days beats one heroic gym session a month.

Health guidelines suggest about 150 minutes of moderate activity a week, but any movement counts. Housework, gardening and taking the stairs all add up.

If you have heart disease, joint problems or have not exercised in years, check in with your doctor before starting something intense. We can help you pick a safe starting point.`
  },
  {
    title: 'Strength Training Isn\'t Just for Athletes',
    category: 'Health Tip',
    imageUrl: '/images/posts/gym.jpg',
    daysAgo: 42,
    content:
`After our thirties we naturally lose muscle each decade, and that loss affects balance, bones and everyday strength. Two short strength sessions a week can slow or reverse it.

You do not need a gym: bodyweight squats, wall push-ups and carrying groceries all count. Start light, stop before pain, and build up slowly.

Ask at your next appointment if you want help designing a routine that fits your health conditions.`
  },
  {
    title: 'Five Quiet Minutes: Easy Ways to Lower Everyday Stress',
    category: 'Health Tip',
    imageUrl: '/images/posts/yoga.jpg',
    daysAgo: 49,
    content:
`Stress is a normal part of life, but constant stress wears the body down — it can affect sleep, blood pressure and mood.

Short, regular breaks work better than rare long ones. Try five minutes of slow breathing, a walk outside without your phone, or gentle stretching before bed.

If stress or low mood is making daily life hard, please bring it up at a visit. It is a health issue like any other, and there are real ways we can help.`
  },
  {
    title: 'Welcome to the Clinic Health Blog',
    category: 'Announcement',
    imageUrl: '/images/posts/family.jpg',
    daysAgo: 57,
    content:
`Welcome to the Clinic Health Blog! This is where Willow Creek Clinic shares practical health tips and practice news with you and your family.

Expect short, plain-language articles written by our own doctors and nurses — no jargon, no miracle cures, and nothing we would not tell you in the exam room.

New posts arrive weekly. If there is a topic you would like us to cover, let us know at the front desk.`
  }
];

async function run() {
  if (!process.env.SEED_PASSWORD) {
    console.error('SEED_PASSWORD is not set in .env — aborting.');
    process.exit(1);
  }
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Connected to MongoDB');

  if (RESET) {
    const dp = await Post.deleteMany({});
    const du = await User.deleteMany({});
    console.log(`--reset: removed ${dp.deletedCount} posts and ${du.deletedCount} users`);
  }

  // Create (or reuse) the demo users
  const authors = [];
  for (const u of USERS) {
    let user = await User.findOne({ email: u.email });
    if (user) {
      console.log(`User already exists, skipping: ${u.email}`);
    } else {
      user = new User(u);
      await user.setPassword(process.env.SEED_PASSWORD); // pbkdf2 hash — no callbacks
      await user.save();
      console.log(`Created user: ${u.fullName} <${u.email}>`);
    }
    authors.push(user);
  }

  // Create the posts (skip any title that already exists so re-running is safe)
  let created = 0;
  for (let i = 0; i < POSTS.length; i++) {
    const p = POSTS[i];
    const exists = await Post.findOne({ title: p.title });
    if (exists) {
      console.log(`Post already exists, skipping: "${p.title}"`);
      continue;
    }
    const when = new Date(Date.now() - p.daysAgo * 24 * 60 * 60 * 1000);
    const post = new Post({
      title: p.title,
      category: p.category,
      content: p.content,
      imageUrl: p.imageUrl,
      author: authors[i % authors.length]._id // alternate between the two authors
    });
    post.createdAt = when;
    post.updatedAt = when;
    // timestamps:false stops Mongoose overwriting our back-dated values
    await post.save({ timestamps: false });
    created++;
    console.log(`Created post (${p.category}, ${when.toDateString()}): "${p.title}"`);
  }

  console.log(`\nDone. Users: ${authors.length} available, posts created this run: ${created}.`);
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
