document.addEventListener('DOMContentLoaded', async () => {
    // Check authentication
    try {
        const authRes = await fetch('/api/check-auth', { credentials: 'same-origin' });
        const authData = await authRes.json();

        if (!authData.isAuthenticated) {
            window.location.href = 'admin-login.html';
            return;
        }

        // Display username
        document.getElementById('admin-username').textContent = `Welcome, ${authData.user.username}`;
    } catch (error) {
        console.error('Auth check failed:', error);
        window.location.href = 'admin-login.html';
        return;
    }

    // Section navigation
    const navItems = document.querySelectorAll('.nav-item[data-section]');
    const sections = document.querySelectorAll('.content-section');
    const sectionTitle = document.getElementById('section-title');

    navItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const targetSection = item.getAttribute('data-section');

            // Update active nav item
            navItems.forEach(nav => nav.classList.remove('active'));
            item.classList.add('active');

            // Show target section
            sections.forEach(section => section.classList.remove('active'));
            document.getElementById(`${targetSection}-section`).classList.add('active');

            // Update title
            sectionTitle.textContent = item.textContent.trim();
        });
    });

    // Logout
    document.getElementById('logout-btn').addEventListener('click', async () => {
        try {
            await fetch('/api/logout', { method: 'POST', credentials: 'same-origin' });
            window.location.href = 'admin-login.html';
        } catch (error) {
            console.error('Logout failed:', error);
        }
    });

    // --- Task Management ---
    const taskForm = document.getElementById('task-form');
    const taskList = document.getElementById('task-list');

    async function fetchTasks() {
        try {
            const res = await fetch('/api/tasks', { credentials: 'same-origin' });
            const data = await res.json();
            if (data.message === 'success') {
                renderTasks(data.data);
            }
        } catch (err) {
            console.error('Error fetching tasks:', err);
        }
    }

    function renderTasks(tasks) {
        taskList.innerHTML = '';

        if (tasks.length === 0) {
            taskList.innerHTML = '<p style="text-align: center; color: #6b7280; padding: 2rem;">No tasks yet. Add your first task above!</p>';
            return;
        }

        // Group tasks by date
        const tasksByDate = {};
        tasks.forEach(task => {
            if (!tasksByDate[task.date]) {
                tasksByDate[task.date] = [];
            }
            tasksByDate[task.date].push(task);
        });

        // Render tasks grouped by date
        Object.keys(tasksByDate).forEach(date => {
            const dateHeader = document.createElement('div');
            dateHeader.className = 'date-header';
            const dateObj = new Date(date + 'T00:00:00');
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            const tomorrow = new Date(today);
            tomorrow.setDate(tomorrow.getDate() + 1);
            const yesterday = new Date(today);
            yesterday.setDate(yesterday.getDate() - 1);

            let dateLabel = dateObj.toLocaleDateString('en-US', {
                weekday: 'long',
                year: 'numeric',
                month: 'long',
                day: 'numeric'
            });

            if (dateObj.getTime() === today.getTime()) {
                dateLabel = '📅 Today - ' + dateObj.toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
            } else if (dateObj.getTime() === tomorrow.getTime()) {
                dateLabel = '⏭️ Tomorrow - ' + dateObj.toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
            } else if (dateObj.getTime() === yesterday.getTime()) {
                dateLabel = '⏮️ Yesterday - ' + dateObj.toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
            }

            dateHeader.innerHTML = `<h3>${dateLabel}</h3>`;
            taskList.appendChild(dateHeader);

            tasksByDate[date].forEach(task => {
                const div = document.createElement('div');
                div.className = 'task-item';
                div.innerHTML = `
                    <div>
                        <strong>${task.description}</strong>
                    </div>
                    <div style="color: ${task.completed ? '#10b981' : '#ef4444'}">
                        ${task.completed ? '✓ Completed' : '○ Pending'}
                    </div>
                `;
                taskList.appendChild(div);
            });
        });
    }

    taskForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const description = document.getElementById('task-desc').value;
        const date = document.getElementById('task-date').value;

        try {
            const res = await fetch('/api/tasks', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ description, date })
            });

            if (res.status === 401) {
                alert('Session expired. Please login again.');
                window.location.href = 'admin-login.html';
                return;
            }

            const data = await res.json();
            if (data.message === 'success') {
                fetchTasks();
                taskForm.reset();
            }
        } catch (err) {
            console.error('Error adding task:', err);
            alert('Failed to add task. Please try again.');
        }
    });

    // --- Photo Gallery ---
    const photoForm = document.getElementById('photo-form');
    const photoGrid = document.getElementById('photo-grid');

    async function fetchPhotos() {
        try {
            const res = await fetch('/api/photos', { credentials: 'same-origin' });
            const data = await res.json();
            if (data.message === 'success') {
                renderPhotos(data.data);
            }
        } catch (err) {
            console.error('Error fetching photos:', err);
        }
    }

    function renderPhotos(photos) {
        photoGrid.innerHTML = '';

        if (photos.length === 0) {
            photoGrid.innerHTML = '<p style="text-align: center; color: #6b7280; padding: 2rem; grid-column: 1/-1;">No photos yet. Upload your first photo above!</p>';
            return;
        }

        photos.forEach(photo => {
            const div = document.createElement('div');
            div.className = 'photo-card';
            div.innerHTML = `
                <img src="/uploads/${photo.filename}" alt="${photo.originalname}">
                <div class="photo-info">
                    <p><strong>${photo.originalname}</strong></p>
                    <p>${new Date(photo.uploadDate).toLocaleDateString()}</p>
                </div>
            `;
            photoGrid.appendChild(div);
        });
    }

    photoForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fileInput = document.getElementById('photo-input');
        const file = fileInput.files[0];
        if (!file) return;

        const formData = new FormData();
        formData.append('photo', file);

        try {
            const res = await fetch('/api/photos', {
                method: 'POST',
                body: formData,
                credentials: 'same-origin'
            });

            if (res.status === 401) {
                alert('Session expired. Please login again.');
                window.location.href = 'admin-login.html';
                return;
            }

            const data = await res.json();
            if (data.message === 'success') {
                fetchPhotos();
                photoForm.reset();
            }
        } catch (err) {
            console.error('Error uploading photo:', err);
            alert('Failed to upload photo. Please try again.');
        }
    });

    // --- Blog Posts Management ---
    const postForm = document.getElementById('post-form');
    const postsList = document.getElementById('posts-list');
    const postCancel = document.getElementById('post-cancel');

    async function fetchPosts() {
        try {
            const res = await fetch('/api/blogs', { credentials: 'same-origin' });
            const data = await res.json();
            if (data.message === 'success') {
                renderPosts(data.data);
            }
        } catch (err) {
            console.error('Error fetching posts:', err);
        }
    }

    function renderPosts(posts) {
        postsList.innerHTML = '';
        if (!posts || posts.length === 0) {
            postsList.innerHTML = '<p style="text-align:center;color:#6b7280;padding:2rem;">No posts yet.</p>';
            return;
        }

        posts.forEach(post => {
            const div = document.createElement('div');
            div.className = 'task-item';
            div.innerHTML = `
                <div style="flex:1">
                    <strong>${post.title}</strong>
                    <div style="color:#9aa;font-size:13px">${new Date(post.publishDate).toLocaleString()} • ${post.category || 'News'}</div>
                </div>
                <div style="display:flex;gap:8px">
                    <button data-id="${post.id}" class="edit-post btn-secondary">Edit</button>
                    <button data-id="${post.id}" class="delete-post btn-danger">Delete</button>
                </div>
            `;
            postsList.appendChild(div);
        });

        // Attach handlers
        document.querySelectorAll('.edit-post').forEach(btn => {
            btn.addEventListener('click', async () => {
                const id = btn.getAttribute('data-id');
                try {
                    const res = await fetch(`/api/blogs/${id}`, { credentials: 'same-origin' });
                    const data = await res.json();
                    if (data.message === 'success') {
                        const p = data.data;
                        document.getElementById('post-id').value = p.id;
                        document.getElementById('post-title').value = p.title || '';
                        document.getElementById('post-excerpt').value = p.excerpt || '';
                        document.getElementById('post-content').value = p.content || '';
                        document.getElementById('post-category').value = p.category || '';
                        // scroll to form
                        document.getElementById('post-title').scrollIntoView({ behavior: 'smooth' });
                    }
                } catch (err) {
                    console.error('Failed to load post', err);
                }
            });
        });

        document.querySelectorAll('.delete-post').forEach(btn => {
            btn.addEventListener('click', async () => {
                const id = btn.getAttribute('data-id');
                if (!confirm('Delete this post?')) return;
                try {
                    const res = await fetch(`/api/blogs/${id}`, { method: 'DELETE', credentials: 'same-origin' });
                    const data = await res.json();
                    if (data.message === 'deleted') fetchPosts();
                } catch (err) {
                    console.error('Failed to delete post', err);
                }
            });
        });
    }

    postForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const id = document.getElementById('post-id').value;
        const title = document.getElementById('post-title').value;
        const excerpt = document.getElementById('post-excerpt').value;
        const content = document.getElementById('post-content').value;
        const category = document.getElementById('post-category').value;
        const imageInput = document.getElementById('post-image');

        const formData = new FormData();
        formData.append('title', title);
        formData.append('excerpt', excerpt);
        formData.append('content', content);
        formData.append('category', category);
        if (imageInput.files[0]) formData.append('image', imageInput.files[0]);

        try {
            let res;
            if (id) {
                res = await fetch(`/api/blogs/${id}`, { method: 'PUT', body: formData, credentials: 'same-origin' });
            } else {
                res = await fetch('/api/blogs', { method: 'POST', body: formData, credentials: 'same-origin' });
            }

            // Attempt to get JSON response (server returns JSON on errors)
            let payload = null;
            try {
                payload = await res.json();
            } catch (parseErr) {
                console.error('Failed to parse JSON response', parseErr);
            }

            if (res.status === 401) {
                alert('Session expired. Please login again.');
                window.location.href = 'admin-login.html';
                return;
            }

            if (!res.ok) {
                const message = (payload && (payload.error || payload.message)) || `Request failed with status ${res.status}`;
                console.error('Save post failed:', message, payload);
                alert('Failed to save post: ' + message);
                return;
            }

            if (payload && payload.message === 'success') {
                fetchPosts();
                postForm.reset();
                document.getElementById('post-id').value = '';
            } else {
                const message = (payload && (payload.error || payload.message)) || 'Unknown server response';
                alert('Failed to save post: ' + message);
            }
        } catch (err) {
            console.error('Error saving post', err);
            alert('Failed to save post: ' + (err.message || err));
        }
    });

    postCancel.addEventListener('click', (e) => {
        e.preventDefault();
        postForm.reset();
        document.getElementById('post-id').value = '';
    });

    // Initial load
    fetchPosts();

    // Initial load
    fetchTasks();
    fetchPhotos();
});
