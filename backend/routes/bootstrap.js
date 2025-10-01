const { Hono } = require('hono');
const db = require('../db');
const tokenRequired = require('../middleware/auth');
const router = new Hono();

const tables = [
    'projects', 'findings', 'companies', 'ships', 'auditors', 'auditees', 
    'login_sessions', 'audit_logs', 'user_documents', 'users'
];

router.get('/', tokenRequired, async (c) => {
    try {
        const dataPromises = tables.map(table => {
            const columns = table === 'users' ? 'id, username, name, role, company' : '*';
            const sql = `SELECT ${columns} FROM ${table}`;
            return db.query(sql).then(result => ({ [table]: result.rows }));
        });

        const results = await Promise.all(dataPromises);
        const data = results.reduce((acc, current) => ({ ...acc, ...current }), {});
        
        return c.json(data);
    } catch (err) {
        return c.json({ message: 'Error bootstrapping data', error: err.message }, 500);
    }
});

module.exports = router;
