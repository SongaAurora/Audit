const jwt = require('jsonwebtoken');
const db = require('../db');

const SECRET_KEY = 'your-super-secret-key-for-dev';

const tokenRequired = async (c, next) => {
    let token;
    const authHeader = c.req.header('authorization');
    if (authHeader && authHeader.startsWith('Bearer ')) {
        token = authHeader.split(' ')[1];
    }

    if (!token) {
        return c.json({ message: 'Token is missing!' }, 401);
    }

    try {
        const decoded = jwt.verify(token, SECRET_KEY);
        const sql = `SELECT username, name, role, company FROM users WHERE username = $1`;
        const { rows } = await db.query(sql, [decoded.username]);
        const user = rows[0];

        if (!user) {
            return c.json({ message: 'User not found!' }, 401);
        }
        c.set('user', user);
        await next();
    } catch (err) {
        if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
            return c.json({ message: 'Token is invalid!', error: err.message }, 401);
        }
        return c.json({ message: 'An internal error occurred', error: err.message }, 500);
    }
};

module.exports = tokenRequired;
