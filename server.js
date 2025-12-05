const express = require('express');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();
const multer = require('multer');
const fs = require('fs');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const cookieParser = require('cookie-parser');
// Load environment variables from .env when present (local development)
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;
const DEBUG = process.env.DEBUG === '1' || process.env.DEBUG === 'true' || process.env.DEBUG === 'true';

// Middleware for JSON parsing
app.use(express.json());
app.use(cookieParser());
app.use(session({
    secret: 'your-secret-key-change-in-production',
    resave: false,
    saveUninitialized: false,
    cookie: {
        secure: false, // set to true if using https
        maxAge: 24 * 60 * 60 * 1000 // 24 hours
    }
}));

// Request logger for debug mode: logs headers, small JSON bodies and request metadata
app.use((req, res, next) => {
    if (!DEBUG) return next();
    try {
        console.group && console.group(`REQ ${req.method} ${req.path}`);
        console.log('Headers:', req.headers);
        console.log('Content-Type:', req.get('content-type'));
        console.log('Content-Length:', req.get('content-length'));
        if (req.is('application/json')) {
            console.log('JSON body (parsed):', req.body);
        }
        console.groupEnd && console.groupEnd();
    } catch (e) {
        console.error('Debug logger failed:', e);
    }
    next();
});

// Serve static files from the 'public' directory
app.use(express.static(path.join(__dirname, 'public')));
// Serve uploaded photos
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Ensure uploads directory exists (multer will fail if missing)
try {
    fs.mkdirSync(path.join(__dirname, 'uploads'), { recursive: true });
} catch (e) {
    console.error('Failed to create uploads directory:', e);
}

// Database Setup
const db = new sqlite3.Database('./database.sqlite', (err) => {
    if (err) {
        console.error('Error opening database', err);
    } else {
        console.log('Connected to the SQLite database.');
        createTables();
    }
});

function createTables() {
    db.run(`CREATE TABLE IF NOT EXISTS tasks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        description TEXT NOT NULL,
        date TEXT NOT NULL,
        completed INTEGER DEFAULT 0
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS photos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        filename TEXT NOT NULL,
        originalname TEXT NOT NULL,
        mimetype TEXT NOT NULL,
        size INTEGER NOT NULL,
        uploadDate TEXT NOT NULL
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS blogs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        content TEXT NOT NULL,
        excerpt TEXT,
        image TEXT,
        author TEXT DEFAULT 'Admin',
        publishDate TEXT NOT NULL,
        category TEXT DEFAULT 'News'
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS admins (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL
    )`, () => {
        // Seed default admin user (username: admin, password: admin123)
        const defaultPassword = bcrypt.hashSync('admin123', 10);
        db.run(`INSERT OR IGNORE INTO admins (username, password) VALUES (?, ?)`,
            ['admin', defaultPassword],
            (err) => {
                if (err) {
                    console.error('Error creating default admin:', err);
                } else {
                    console.log('Default admin user created (username: admin, password: admin123)');
                }
            }
        );
    });
}

// Multer Setup for File Uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'uploads/');
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + path.extname(file.originalname));
    }
});
const upload = multer({ storage: storage });

// --- Authentication Middleware ---
function requireAuth(req, res, next) {
    if (req.session && req.session.isAuthenticated) {
        next();
    } else {
        res.status(401).json({ error: 'Unauthorized. Please login first.' });
    }
}

// --- API Endpoints ---

// Auth endpoints
app.post('/api/login', (req, res) => {
    const { username, password } = req.body;

    db.get('SELECT * FROM admins WHERE username = ?', [username], async (err, admin) => {
        if (err) {
            return res.status(500).json({ error: 'Database error' });
        }

        if (!admin) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        const isValidPassword = await bcrypt.compare(password, admin.password);

        if (!isValidPassword) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        req.session.isAuthenticated = true;
        req.session.userId = admin.id;
        req.session.username = admin.username;

        res.json({
            message: 'Login successful',
            user: { username: admin.username }
        });
    });
});

app.post('/api/logout', (req, res) => {
    req.session.destroy((err) => {
        if (err) {
            return res.status(500).json({ error: 'Logout failed' });
        }
        res.json({ message: 'Logout successful' });
    });
});

app.get('/api/check-auth', (req, res) => {
    if (req.session && req.session.isAuthenticated) {
        res.json({
            isAuthenticated: true,
            user: { username: req.session.username }
        });
    } else {
        res.json({ isAuthenticated: false });
    }
});

// Basic API endpoint
app.get('/api/hello', (req, res) => {
    res.json({ message: 'Hello from the Node.js backend!' });
});

// Tasks API
app.get('/api/tasks', (req, res) => {
    db.all("SELECT * FROM tasks ORDER BY date DESC, id DESC", [], (err, rows) => {
        if (err) {
            res.status(400).json({ "error": err.message });
            return;
        }
        res.json({
            "message": "success",
            "data": rows
        });
    });
});

app.post('/api/tasks', requireAuth, (req, res) => {
    const { description, date } = req.body;
    db.run(`INSERT INTO tasks (description, date) VALUES (?, ?)`, [description, date], function (err) {
        if (err) {
            res.status(400).json({ "error": err.message });
            return;
        }
        res.json({
            "message": "success",
            "data": { id: this.lastID, description, date, completed: 0 }
        });
    });
});

// Photos API
app.post('/api/photos', requireAuth, upload.single('photo'), (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
    }

    const { filename, originalname, mimetype, size } = req.file;
    const uploadDate = new Date().toISOString();

    db.run(`INSERT INTO photos (filename, originalname, mimetype, size, uploadDate) VALUES (?, ?, ?, ?, ?)`,
        [filename, originalname, mimetype, size, uploadDate],
        function (err) {
            if (err) {
                res.status(400).json({ "error": err.message });
                return;
            }
            res.json({
                "message": "success",
                "data": { id: this.lastID, filename, originalname, mimetype, size, uploadDate }
            });
        }
    );
});

app.get('/api/photos', (req, res) => {
    db.all("SELECT * FROM photos ORDER BY id DESC", [], (err, rows) => {
        if (err) {
            res.status(400).json({ "error": err.message });
            return;
        }
        res.json({
            "message": "success",
            "data": rows
        });
    });
});

// --- Blogs API ---
app.get('/api/blogs', (req, res) => {
    db.all("SELECT * FROM blogs ORDER BY publishDate DESC", [], (err, rows) => {
        if (err) {
            res.status(400).json({ "error": err.message });
            return;
        }
        res.json({ message: 'success', data: rows });
    });
});

// Lightweight debug endpoint to inspect session, cookies and server state when DEBUG=1
app.get('/debug', (req, res) => {
    if (!DEBUG) return res.status(404).send('Not found');
    res.json({
        debug: true,
        env: process.env.NODE_ENV || 'development',
        cookies: req.cookies,
        session: req.session || null,
        uploadsDirExists: fs.existsSync(path.join(__dirname, 'uploads'))
    });
});

app.get('/api/blogs/:id', (req, res) => {
    const id = req.params.id;
    db.get('SELECT * FROM blogs WHERE id = ?', [id], (err, row) => {
        if (err) return res.status(400).json({ error: err.message });
        if (!row) return res.status(404).json({ error: 'Not found' });
        res.json({ message: 'success', data: row });
    });
});

app.post('/api/blogs', requireAuth, upload.single('image'), (req, res) => {
    const { title, content, excerpt, author, category } = req.body;
    const image = req.file ? req.file.filename : null;
    const publishDate = new Date().toISOString();

    console.log('POST /api/blogs -> creating blog:', { title, excerpt, author, category, image });

    db.run(`INSERT INTO blogs (title, content, excerpt, image, author, publishDate, category) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [title, content, excerpt, image, author || 'Admin', publishDate, category || 'News'], function (err) {
            if (err) {
                console.error('Error inserting blog:', err);
                res.status(500).json({ error: err.message || 'Database error' });
                return;
            }
            db.get('SELECT * FROM blogs WHERE id = ?', [this.lastID], (err, row) => {
                if (err) {
                    console.error('Error fetching created blog:', err);
                    return res.status(500).json({ error: err.message || 'Database error' });
                }
                res.json({ message: 'success', data: row });
            });
        }
    );
});

app.put('/api/blogs/:id', requireAuth, upload.single('image'), (req, res) => {
    const id = req.params.id;
    const { title, content, excerpt, author, category } = req.body;
    const image = req.file ? req.file.filename : null;

    // Build parts dynamically
    const updates = [];
    const params = [];
    if (title) { updates.push('title = ?'); params.push(title); }
    if (content) { updates.push('content = ?'); params.push(content); }
    if (excerpt) { updates.push('excerpt = ?'); params.push(excerpt); }
    if (author) { updates.push('author = ?'); params.push(author); }
    if (category) { updates.push('category = ?'); params.push(category); }
    if (image) { updates.push('image = ?'); params.push(image); }

    if (updates.length === 0) return res.status(400).json({ error: 'No fields to update' });

    params.push(id);
    const sql = `UPDATE blogs SET ${updates.join(', ')} WHERE id = ?`;

    db.run(sql, params, function (err) {
        if (err) return res.status(400).json({ error: err.message });
        db.get('SELECT * FROM blogs WHERE id = ?', [id], (err, row) => {
            if (err) return res.status(400).json({ error: err.message });
            res.json({ message: 'success', data: row });
        });
    });
});

app.delete('/api/blogs/:id', requireAuth, (req, res) => {
    const id = req.params.id;
    db.get('SELECT * FROM blogs WHERE id = ?', [id], (err, row) => {
        if (err) return res.status(400).json({ error: err.message });
        if (!row) return res.status(404).json({ error: 'Not found' });

        db.run('DELETE FROM blogs WHERE id = ?', [id], function (err) {
            if (err) return res.status(400).json({ error: err.message });
            // Optionally remove image file
            if (row.image) {
                const imagePath = path.join(__dirname, 'uploads', row.image);
                fs.unlink(imagePath, () => { });
            }
            res.json({ message: 'deleted' });
        });
    });
});

// If an API route wasn't matched, return JSON 404 instead of serving index.html
// Use a named param with a wildcard pattern so path-to-regexp accepts it.
app.all(/^\/api\/.*$/, (req, res) => {
    res.status(404).json({ error: 'API route not found' });
});

// Fallback to index.html for any other requests
app.use((req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Global error handler — return JSON for API requests and log errors
app.use((err, req, res, next) => {
    console.error('Unhandled error:', err && err.stack ? err.stack : err);
    const acceptsJSON = req.headers.accept && req.headers.accept.indexOf('application/json') !== -1;
    if (acceptsJSON || req.path.startsWith('/api/')) {
        res.status(500).json({ error: err && err.message ? err.message : 'Internal Server Error' });
    } else {
        res.status(500).send('<h1>Internal Server Error</h1>');
    }
});

app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});
