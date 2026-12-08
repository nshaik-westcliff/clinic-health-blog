// Small formatting helpers shared by routes, views and the JSON API.

// Estimated reading time in minutes: words / 200, rounded up, at least 1
function readingTime(text) {
  const words = String(text || '').split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}

// "Dec 8, 2026" style date
function formatDate(date) {
  return new Date(date).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
}

// First name of an author ("Dr. Maya Lee" -> "Dr.") is odd, so skip a leading
// title like Dr./Nurse and use the next word ("Maya", "Sam").
function firstName(fullName) {
  if (!fullName) return 'Staff';
  const parts = fullName.trim().split(/\s+/);
  const titles = ['dr.', 'dr', 'nurse', 'mr.', 'mr', 'ms.', 'ms', 'mrs.', 'mrs'];
  const first = titles.includes(parts[0].toLowerCase()) && parts[1] ? parts[1] : parts[0];
  return first;
}

module.exports = { readingTime, formatDate, firstName };
