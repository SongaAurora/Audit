const { Hono } = require('hono');
const { v4: uuidv4 } = require('uuid');
const path = require('path');
const db = require('../db');
const tokenRequired = require('../middleware/auth');
const router = new Hono();

// Upload a single document
router.post('/upload', tokenRequired, async (c) => {
    const formData = await c.req.formData();
    const file = formData.get('document');

    if (!file) {
        return c.json({ message: 'Please upload a file.' }, 400);
    }
    
    // In a real app, you would upload the file's ArrayBuffer to a service like Cloudflare R2 here.
    // For this example, we'll just generate a unique key as if it were uploaded.
    const uniqueSuffix = uuidv4();
    const storageKey = uniqueSuffix + path.extname(file.name);

    return c.json({
        message: 'File processed successfully. Ready for finalization.',
        filename: storageKey 
    });
});

// Finalize upload by saving metadata to DB
router.post('/finalize', tokenRequired, async (c) => {
    const { name, type, size, storageKey, projectId, shipId, companyName } = await c.req.json();
    const user = c.get('user');
    
    const sql = `INSERT INTO user_documents (name, type, size, storage_key, uploaded_by, "timestamp", project_id, ship_id, company_name)
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *`;
                 
    const params = [
        name, type, size, storageKey, user.username, new Date().toISOString(),
        projectId, shipId, companyName
    ];

    try {
        const result = await db.query(sql, params);
        return c.json(result.rows[0], 201);
    } catch (err) {
        return c.json({ message: 'Database error', error: err.message }, 500);
    }
});

module.exports = router;
