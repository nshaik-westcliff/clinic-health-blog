// Post model: a health tip or announcement
const mongoose = require('mongoose');

const postSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 150 },
    category: {
      type: String,
      required: true,
      enum: ['Health Tip', 'Announcement'] // only these two allowed
    },
    content: { type: String, required: true, trim: true },
    imageUrl: { type: String, trim: true }, // optional, e.g. /images/posts/water.jpg or /uploads/abc.jpg
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User' } // staff who wrote it
  },
  { timestamps: true } // adds createdAt and updatedAt automatically
);

module.exports = mongoose.model('Post', postSchema);