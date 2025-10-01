const { Hono } = require('hono');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../db');
const router = new Hono();

const SECRET_KEY = 'your-super-secret-key-for-dev';

router.post('/login', async (c) => {
    const { username, password } = await c.req.json();

    if (!username || !password) {
        return c.json({ message: 'Missing credentials' }, 401);
    }

    try {
        const sql = `SELECT * FROM users WHERE username = $1`;
        const { rows } = await db.query(sql, [username]);
        const user = rows[0];

        if (!user) {
            return c.json({ message: 'Invalid username or password' }, 401);
        }

        const passwordIsValid = bcrypt.compareSync(password, user.password_hash);
        if (!passwordIsValid) {
            return c.json({ message: 'Invalid username or password' }, 401);
        }

        const token = jwt.sign({ username: user.username }, SECRET_KEY, { expiresIn: '24h' });

        // Log the login session (fire-and-forget)
        const ip = c.req.header('cf-connecting-ip') || 'unknown';
        const logSql = `INSERT INTO login_sessions (timestamp, user_name, user_role, ip_address, success) VALUES ($1, $2, $3, $4, $5)`;
        db.query(logSql, [new Date().toISOString(), user.name, user.role, ip, true]).catch(err => console.error("Login logging failed:", err));

        const user_data = {
            username: user.username,
            name: user.name,
            role: user.role,
            company: user.company,
        };
        
        return c.json({ token, user: user_data });

    } catch (err) {
        return c.json({ message: 'Database error', error: err.message }, 500);
    }
});

module.exports = router;
