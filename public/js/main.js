// Site JavaScript: Ajax "Load More" button + PWA service worker registration.
// Loaded on every page by the layout. Uses jQuery (already on the page).

$(function () {
  // ---------- Ajax Load More ----------
  var $button = $('#loadMore');
  var $list = $('#postList');

  // Build the same Bootstrap card markup as views/mixins/post-card.pug.
  // We use .text() for user content so it is safely escaped.
  function buildCard(post) {
    var preview = post.content.length > 100 ? post.content.substring(0, 100) + '...' : post.content;
    var $card = $(
      '<div class="col-md-4 mb-4">' +
        '<div class="card h-100">' +
          '<div class="card-img-placeholder"></div>' +
          '<div class="card-body d-flex flex-column">' +
            '<h5 class="card-title"></h5>' +
            '<p class="card-text"></p>' +
            '<a class="btn btn-primary mt-auto align-self-start">Read More</a>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
    $card.find('.card-img-placeholder').text(post.category);
    $card.find('.card-title').text(post.title);
    $card.find('.card-text').text(preview);
    $card.find('a').attr('href', '/posts/' + post._id);
    return $card;
  }

  if ($button.length && $list.length) {
    $button.on('click', function () {
      var skip = parseInt($button.data('skip'), 10) || 0;
      var category = $button.data('category') || '';

      // Ask the server for the next 6 posts as JSON
      $.getJSON('/api/posts', { skip: skip, category: category })
        .done(function (data) {
          data.posts.forEach(function (post) {
            $list.append(buildCard(post));
          });
          // Remember how many we have shown, for the next click
          $button.data('skip', skip + data.posts.length);
          // No more posts left? Hide the button.
          if (!data.hasMore) {
            $button.hide();
          }
        })
        .fail(function () {
          alert('Could not load more posts. Please try again.');
        });
    });
  }

  // ---------- PWA: register the service worker ----------
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(function (err) {
      console.error('Service worker registration failed:', err);
    });
  }
});
