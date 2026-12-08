// Site JavaScript (ES6): Ajax "Load More" button + PWA service worker registration.
// Loaded on every page by the layout. Uses jQuery (already on the page).

$(() => {
  // ---------- Ajax Load More ----------
  const $button = $('#loadMore');
  const $list = $('#postList');

  // Build the same Bootstrap card markup as views/mixins/post-card.pug.
  // We use .text()/.attr() for user content so it is safely escaped.
  const buildCard = (post) => {
    const preview = post.content.length > 100 ? `${post.content.substring(0, 100)}...` : post.content;
    const image = post.imageUrl
      ? '<img class="card-img-top post-card-img" alt="">'
      : '<div class="card-img-placeholder"></div>';
    const $card = $(`
      <div class="col-md-4 mb-4">
        <div class="card h-100 post-card">
          ${image}
          <div class="card-body d-flex flex-column">
            <span class="badge badge-category align-self-start mb-2"></span>
            <h5 class="card-title"></h5>
            <p class="card-text"></p>
            <p class="card-meta text-muted small mb-2"></p>
            <a class="btn btn-primary mt-auto align-self-start">Read More</a>
          </div>
        </div>
      </div>
    `);
    if (post.imageUrl) {
      $card.find('.post-card-img')
        .attr('src', post.imageUrl)
        .attr('alt', `Photo for: ${post.title}`);
    } else {
      $card.find('.card-img-placeholder').text(post.category);
    }
    $card.find('.badge-category').text(post.category);
    $card.find('.card-title').text(post.title);
    $card.find('.card-text').text(preview);
    // Same meta line the server renders: "Dec 8, 2026 · Maya · 3 min read"
    $card.find('.card-meta').text(`${post.dateText} · ${post.authorFirst} · ${post.minutes} min read`);
    $card.find('a').attr('href', `/posts/${post._id}`).attr('aria-label', `Read more: ${post.title}`);
    return $card;
  };

  if ($button.length && $list.length) {
    $button.on('click', () => {
      const skip = parseInt($button.data('skip'), 10) || 0;
      const category = $button.data('category') || '';
      const q = $button.data('q') || ''; // current search text (blog page)

      // Ask the server for the next 6 posts matching the same filters
      $.getJSON('/api/posts', { skip, category, q })
        .done((data) => {
          data.posts.forEach((post) => $list.append(buildCard(post)));
          // Remember how many we have shown, for the next click
          $button.data('skip', skip + data.posts.length);
          // No more posts left? Hide the button.
          if (!data.hasMore) $button.hide();
        })
        .fail(() => {
          alert('Could not load more posts. Please try again.');
        });
    });
  }

  // ---------- PWA: register the service worker ----------
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch((err) => {
      console.error('Service worker registration failed:', err);
    });
  }
});
