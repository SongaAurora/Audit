const { Hono } = require('hono');
const db = require('../db');
const tokenRequired = require('../middleware/auth');
const bcrypt = require('bcryptjs');
const router = new Hono();

const TABLE_MAP = {
    projects: 'projects', findings: 'findings', companies: 'companies', ships: 'ships',
    auditors: 'auditors', auditees: 'auditees', documents: 'user_documents',
};

// Helper for user management side-effects
const handleUserManagement = async (collection, data) => {
    const role = collection.slice(0, -1); // 'companies' -> 'company'
    const { username, name, password, company } = data;
    
    if (!username || !name) return;

    const companyForUser = role === 'auditee' ? company : (role === 'company' ? name : undefined);

    const { rows } = await db.query(`SELECT id, password_hash FROM users WHERE username = $1`, [username]);
    const existingUser = rows[0];

    const password_hash = existingUser && !password 
        ? existingUser.password_hash 
        : bcrypt.hashSync(password || 'password', 10);
            
    if (existingUser) {
        const updateUserSql = `UPDATE users SET name = $1, password_hash = $2, role = $3, company = $4 WHERE id = $5`;
        await db.query(updateUserSql, [name, password_hash, role, companyForUser, existingUser.id]);
    } else {
        const insertUserSql = `INSERT INTO users (username, name, password_hash, role, company) VALUES ($1, $2, $3, $4, $5)`;
        await db.query(insertUserSql, [username, name, password_hash, role, companyForUser]);
    }
};

router.post('/:collection', tokenRequired, async (c) => {
    const collection = c.req.param('collection');
    if (!TABLE_MAP[collection]) return c.json({ message: 'Invalid collection' }, 404);
    const table = TABLE_MAP[collection];
    const data = await c.req.json();

    try {
        if (['companies', 'auditors', 'auditees'].includes(collection)) {
            await handleUserManagement(collection, data);
        }

        const cols = Object.keys(data).filter(k => k !== 'id' && k !== 'username' && k !== 'password');
        const placeholders = cols.map((_, i) => `$${i + 1}`).join(', ');
        const values = cols.map(k => (typeof data[k] === 'object' && data[k] !== null) ? JSON.stringify(data[k]) : data[k]);

        const sql = `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${placeholders}) RETURNING *`;
        const result = await db.query(sql, values);
        
        return c.json(result.rows[0], 201);

    } catch (err) {
        return c.json({ message: 'Error creating item', error: err.message }, 500);
    }
});

router.put('/:collection/:id', tokenRequired, async (c) => {
    const collection = c.req.param('collection');
    const id = c.req.param('id');
    if (!TABLE_MAP[collection]) return c.json({ message: 'Invalid collection' }, 404);
    const table = TABLE_MAP[collection];
    const data = await c.req.json();

    try {
        if (['companies', 'auditors', 'auditees'].includes(collection)) {
            await handleUserManagement(collection, data);
        }
        
        const cols = Object.keys(data).filter(k => k !== 'id' && k !== 'username' && k !== 'password');
        const setClause = cols.map((k, i) => `${k} = $${i + 1}`).join(', ');
        const values = cols.map(k => (typeof data[k] === 'object' && data[k] !== null) ? JSON.stringify(data[k]) : data[k]);

        const sql = `UPDATE ${table} SET ${setClause} WHERE id = $${cols.length + 1} RETURNING *`;
        const result = await db.query(sql, [...values, id]);
        
        if (result.rowCount === 0) return c.json({ message: 'Item not found' }, 404);
        return c.json(result.rows[0]);

    } catch (err) {
        return c.json({ message: 'Error updating item', error: err.message }, 500);
    }
});

router.delete('/:collection/:id', tokenRequired, async (c) => {
    const collection = c.req.param('collection');
    const id = c.req.param('id');
    if (!TABLE_MAP[collection]) return c.json({ message: 'Invalid collection' }, 404);
    const table = TABLE_MAP[collection];

    try {
        const sql = `DELETE FROM ${table} WHERE id = $1`;
        const result = await db.query(sql, [id]);

        if (result.rowCount === 0) return c.json({ message: 'Item not found' }, 404);
        return c.body(null, 204);
    } catch (err) {
        return c.json({ message: 'Error deleting item', error: err.message }, 500);
    }
});

module.exports = router;
