const { Hono } = require('hono');
const { cors } = require('hono/cors');
const authRoutes = require('./routes/auth');
const bootstrapRoutes = require('./routes/bootstrap');
const genericRoutes = require('./routes/generic');
const projectRoutes = require('./routes/projects');
const documentRoutes = require('./routes/documents');

const app = new Hono();

// Add cors middleware to all api routes
app.use('/api/*', cors());

// Define API routes
const api = new Hono();

api.route('/auth', authRoutes);
api.route('/bootstrap', bootstrapRoutes);
api.route('/projects', projectRoutes);
api.route('/documents', documentRoutes);

// Generic routes for collections like companies, ships, etc.
api.route('/', genericRoutes); 

// Mount the main API router under /api
app.route('/api', api);

// The `export default app` is the standard for Hono with Cloudflare Workers
module.exports = app;
