const { Pool } = require('@neondatabase/serverless');

// The pool will use the DATABASE_URL environment variable
// from Cloudflare secrets or the .dev.vars file for local development.
const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
});

pool.on('connect', () => {
    console.log('Connected to the serverless PostgreSQL database.');
});

pool.on('error', (err) => {
    console.error('Unexpected error on idle client', err);
    process.exit(-1);
});

module.exports = {
    query: (text, params) => pool.query(text, params),
    pool: pool,
};
