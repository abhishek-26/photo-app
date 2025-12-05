document.addEventListener('DOMContentLoaded', () => {
    // API Interaction
    const checkServerBtn = document.getElementById('server-check-btn');
    const apiResponse = document.getElementById('api-response');

    if (checkServerBtn && apiResponse) {
        checkServerBtn.addEventListener('click', async () => {
            checkServerBtn.textContent = 'Checking...';
            checkServerBtn.disabled = true;

            try {
                const response = await fetch('/api/hello');
                const data = await response.json();

                apiResponse.textContent = `✅ Success: ${data.message}`;
                apiResponse.classList.remove('hidden', 'error');
                apiResponse.classList.add('success');
            } catch (error) {
                console.error('Error fetching data:', error);
                apiResponse.textContent = '❌ Error: Could not connect to the backend.';
                apiResponse.classList.remove('hidden', 'success');
                apiResponse.classList.add('error');
            } finally {
                checkServerBtn.textContent = 'Check Server Status';
                checkServerBtn.disabled = false;
            }
        });
    }

    // Smooth Scrolling for Anchor Links
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            e.preventDefault();
            const targetId = this.getAttribute('href');
            if (targetId === '#') return;

            const targetElement = document.querySelector(targetId);
            if (targetElement) {
                targetElement.scrollIntoView({
                    behavior: 'smooth'
                });
            }
        });
    });

    // Mobile Menu Toggle (Basic Implementation)
    const mobileMenuBtn = document.getElementById('mobile-menu');
    const navLinks = document.querySelector('.nav-links');

    if (mobileMenuBtn && navLinks) {
        mobileMenuBtn.addEventListener('click', () => {
            // Toggle display for demo purposes. In a real app, you'd toggle a class like 'open'
            if (navLinks.style.display === 'flex') {
                navLinks.style.display = 'none';
            } else {
                navLinks.style.display = 'flex';
                navLinks.style.flexDirection = 'column';
                navLinks.style.position = 'absolute';
                navLinks.style.top = '70px';
                navLinks.style.left = '0';
                navLinks.style.width = '100%';
                navLinks.style.background = 'rgba(15, 23, 42, 0.95)';
                navLinks.style.padding = '2rem';
                navLinks.style.backdropFilter = 'blur(10px)';
            }
        });
    }

    // Intersection Observer for Scroll Animations
    const observerOptions = {
        threshold: 0.1
    };

    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.style.opacity = '1';
                entry.target.style.transform = 'translateY(0)';
                observer.unobserve(entry.target);
            }
        });
    }, observerOptions);

    // Select elements to animate on scroll (e.g., feature cards)
    const featureCards = document.querySelectorAll('.feature-card');
    featureCards.forEach((card, index) => {
        card.style.opacity = '0';
        card.style.transform = 'translateY(20px)';
        card.style.transition = `all 0.6s ease-out ${index * 0.1}s`;
        observer.observe(card);
    });

    // --- Task Management ---
    const taskForm = document.getElementById('task-form');
    const taskList = document.getElementById('task-list');

    if (taskList) {
        // Fetch Tasks
        async function fetchTasks() {
            try {
                const res = await fetch('/api/tasks');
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
                taskList.innerHTML = '<p style="text-align: center; color: var(--text-muted); padding: 2rem;">No tasks yet.</p>';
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
                // Create date header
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

                // Render tasks for this date
                tasksByDate[date].forEach(task => {
                    const div = document.createElement('div');
                    div.className = 'task-item';
                    div.innerHTML = `
                        <div>
                            <strong>${task.description}</strong>
                        </div>
                        <div style="color: ${task.completed ? '#4ade80' : '#f87171'}">
                            ${task.completed ? '✓ Completed' : '○ Pending'}
                        </div>
                    `;
                    taskList.appendChild(div);
                });
            });
        }

        // Add Task (only if form exists)
        if (taskForm) {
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
                    const data = await res.json();
                    if (data.message === 'success') {
                        fetchTasks(); // Refresh list
                        taskForm.reset();
                    }
                } catch (err) {
                    console.error('Error adding task:', err);
                }
            });
        }

        // Initial Load
        fetchTasks();
    }

    // --- Photo Gallery ---
    const photoForm = document.getElementById('photo-form');
    const photoGrid = document.getElementById('photo-grid');

    if (photoGrid) {
        // Fetch Photos
        async function fetchPhotos() {
            try {
                const res = await fetch('/api/photos');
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
                photoGrid.innerHTML = '<p style="text-align: center; color: var(--text-muted); padding: 2rem; grid-column: 1/-1;">No photos yet.</p>';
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

        // Upload Photo (only if form exists)
        if (photoForm) {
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
                        body: formData
                    });
                    const data = await res.json();
                    if (data.message === 'success') {
                        fetchPhotos(); // Refresh grid
                        photoForm.reset();
                    }
                } catch (err) {
                    console.error('Error uploading photo:', err);
                }
            });
        }

        // Initial Load
        fetchPhotos();
    }
});
