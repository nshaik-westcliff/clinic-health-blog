// User model: a staff member who can log in and write posts.
// passport-local-mongoose adds username/password handling for us
// (it stores a salt + pbkdf2 hash, never the plain password).
const mongoose = require('mongoose');

// Some package versions export the plugin under .default,
// so fall back to that if the plain require is not a function.
let passportLocalMongoose = require('passport-local-mongoose');
if (typeof passportLocalMongoose !== 'function' && passportLocalMongoose.default) {
  passportLocalMongoose = passportLocalMongoose.default;
}

const userSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true }
  },
  { timestamps: true }
);

// Use the email address as the login "username".
// usernameLowerCase makes sign-up AND login lowercase the email the same way,
// so "Nurse@Clinic.com" and "nurse@clinic.com" are the same account.
// The plugin adds .register(), .authenticate(), serialize/deserialize helpers, etc.
userSchema.plugin(passportLocalMongoose, { usernameField: 'email', usernameLowerCase: true });

module.exports = mongoose.model('User', userSchema);
