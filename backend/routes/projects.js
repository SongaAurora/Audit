const { Hono } = require('hono');
const db = require('../db');
const tokenRequired = require('../middleware/auth');
const router = new Hono();

router.post('/:projectId/submit', tokenRequired, async (c) => {
    const projectId = c.req.param('projectId');
    const submission = await c.req.json();
    const user = c.get('user');

    try {
        const projectResult = await db.query('SELECT submitted_audits, name, company FROM projects WHERE id = $1', [projectId]);
        const project = projectResult.rows[0];

        if (!project) return c.json({ message: 'Project not found' }, 404);

        const submissions = project.submitted_audits || [];
        submissions.push(submission);

        const updateSql = `UPDATE projects SET submitted_audits = $1, status = 'completed' WHERE id = $2`;
        await db.query(updateSql, [JSON.stringify(submissions), projectId]);

        // Log the event (fire-and-forget)
        const logSql = `INSERT INTO audit_logs (timestamp, event_name, user_name, project_name, company, score) VALUES ($1, $2, $3, $4, $5, $6)`;
        db.query(logSql, [
            submission.timestamp,
            'audit_submitted',
            user.name,
            project.name,
            project.company,
            submission.score
        ]).catch(err => console.error("Failed to write audit log:", err));

        return c.json({ message: 'Audit submitted successfully' });

    } catch (err) {
        return c.json({ message: 'Database error', error: err.message }, 500);
    }
});

module.exports = router;
