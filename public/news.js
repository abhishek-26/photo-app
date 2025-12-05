document.addEventListener('DOMContentLoaded', async () => {
    const list = document.getElementById('news-list');

    function el(tag, cls, html) {
        const d = document.createElement(tag);
        if (cls) d.className = cls;
        if (html !== undefined) d.innerHTML = html;
        return d;
    }

    function renderPosts(posts) {
        list.innerHTML = '';
        if (!posts || posts.length === 0) {
            list.innerHTML = '<p style="text-align:center;color:#9aa;padding:2rem;">No posts yet.</p>';
            return;
        }

        posts.forEach(post => {
            const card = el('article', 'news-card');
            const date = new Date(post.publishDate).toLocaleDateString();
            card.innerHTML = `
                <div class="news-meta">${date} • ${post.category || 'News'}</div>
                <h2 class="news-title">${post.title}</h2>
                <p class="news-excerpt">${post.excerpt || (post.content || '').slice(0, 150) + '...'}</p>
            `;

            if (post.image) {
                const imgWrap = el('div', 'news-image');
                imgWrap.innerHTML = `<img src="/uploads/${post.image}" alt="${post.title}" style="max-width:100%;border-radius:8px;margin-bottom:10px">`;
                card.insertBefore(imgWrap, card.firstChild);
            }

            const readMore = el('a', 'read-more', 'Read more →');
            readMore.href = `#post-${post.id}`;
            readMore.addEventListener('click', (e) => {
                e.preventDefault();
                // Show simple modal with full content
                showModal(post);
            });

            card.appendChild(readMore);
            list.appendChild(card);
        });
    }

    function showModal(post) {
        const modal = document.createElement('div');
        modal.className = 'news-modal';
        modal.style.position = 'fixed';
        modal.style.left = 0;
        modal.style.top = 0;
        modal.style.width = '100%';
        modal.style.height = '100%';
        modal.style.background = 'rgba(0,0,0,0.6)';
        modal.style.display = 'flex';
        modal.style.alignItems = 'center';
        modal.style.justifyContent = 'center';
        modal.style.zIndex = 9999;

        const box = document.createElement('div');
        box.style.background = '#071020';
        box.style.padding = '24px';
        box.style.borderRadius = '12px';
        box.style.maxWidth = '850px';
        box.style.width = '92%';
        box.style.maxHeight = '86%';
        box.style.overflow = 'auto';

        box.innerHTML = `
            <h2 style="margin-top:0">${post.title}</h2>
            <div style="color:#9aa;margin-bottom:12px">${new Date(post.publishDate).toLocaleString()} • ${post.author || 'Admin'}</div>
            ${post.image ? `<img src="/uploads/${post.image}" style="max-width:100%;border-radius:8px;margin-bottom:12px">` : ''}
            <div style="line-height:1.6;color:#cbd5e1">${post.content}</div>
            <div style="text-align:right;margin-top:16px"><button id="close-post" class="btn-primary">Close</button></div>
        `;

        modal.appendChild(box);
        document.body.appendChild(modal);

        document.getElementById('close-post').addEventListener('click', () => modal.remove());
        modal.addEventListener('click', (e) => { if (e.target === modal) modal.remove(); });
    }

    try {
        const res = await fetch('/api/blogs');
        const data = await res.json();
        if (data.message === 'success') {
            renderPosts(data.data);
        } else {
            list.innerHTML = '<p style="text-align:center;color:#f88;padding:2rem;">Failed to load posts.</p>';
        }
    } catch (err) {
        console.error('Failed to load blogs', err);
        list.innerHTML = '<p style="text-align:center;color:#f88;padding:2rem;">Failed to load posts.</p>';
    }
});
