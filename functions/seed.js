const db = require('./db');
const bcrypt = require('bcryptjs');

// For local seeding, ensure a .env file with DATABASE_URL is present
// or the variable is set in the environment.
if (!process.env.DATABASE_URL) {
  require('dotenv').config();
}

if (!process.env.DATABASE_URL) {
    console.error("ERROR: DATABASE_URL environment variable is not set.");
    console.error("Please create a .env file in the 'functions' directory with your database connection string.");
    process.exit(1);
}

// Mock data, same as the original idb.ts
const initialDb = {
  users: [
    { username: 'admin', name: 'Admin User', password: 'password', role: 'admin', company: undefined },
    { username: 'maersk_admin', name: 'Maersk Shipping', password: 'password', role: 'company', company: 'Maersk Shipping' },
    { username: 'msc_admin', name: 'MSC Cargo', password: 'password', role: 'company', company: 'MSC Cargo' },
    { username: 'johndoe', name: 'John Doe', password: 'password', role: 'auditor', company: undefined },
    { username: 'janesmith', name: 'Jane Smith', password: 'password', role: 'auditor', company: undefined },
    { username: 'auditee1', name: 'Bob Vance', password: 'password', role: 'auditee', company: 'Maersk Shipping' },
    { username: 'ship_alabama', name: 'Maersk Alabama', password: 'password', role: 'ship', company: 'Maersk Shipping' },
    { username: 'ship_oscar', name: 'MSC Oscar', password: 'password', role: 'ship', company: 'MSC Cargo' },
  ],
  companies: [
    { id: 1, name: 'Maersk Shipping', address: 'Copenhagen, Denmark', contact: 'Jane Doe', email: 'contact@maersk.com', phone: '+4533633363', status: 'active' },
    { id: 2, name: 'MSC Cargo', address: 'Geneva, Switzerland', contact: 'John Smith', email: 'info@msc.com', phone: '+41227038888', status: 'active' },
  ],
  ships: [
    { id: 1, name: 'Maersk Alabama', imo: '9394912', type: 'Container Ship', company: 'Maersk Shipping', mmsi: '367491000', flag: 'USA', class_society: 'ABS', call_sign: 'WDD7285', built_year: 1998, grt: '14120', dwt: '15715', loa: 155.0, beam: 25.0, draft: 9.5, lat: 38.9637, lng: 35.2433 },
    { id: 2, name: 'MSC Oscar', imo: '9703291', type: 'Container Ship', company: 'MSC Cargo', mmsi: '355949000', flag: 'Panama', class_society: 'DNV', call_sign: '3FBT8', built_year: 2015, grt: '192237', dwt: '199272', loa: 395.4, beam: 59.0, draft: 16.0, lat: 4.2833, lng: 119.5333 },
  ],
  auditors: [
    { id: 1, name: 'John Doe', specialization: 'ISM/ISPS Specialist', status: 'active' },
    { id: 2, name: 'Jane Smith', specialization: 'VDR & Navigation Expert', status: 'active' },
  ],
  auditees: [
    { id: 1, name: 'Bob Vance', company: 'Maersk Shipping' },
    { id: 2, name: 'Alice Williams', company: 'MSC Cargo' },
  ],
  projects: [
    { id: 1, name: 'Annual ISM Audit - Maersk Alabama', type: 'ISM/ISPS', company: 'Maersk Shipping', ship: 'Maersk Alabama', auditor: 'John Doe', status: 'active', dates: '2024-08-15', template: 'erna.xlsx', layout: 'Inspection Layout', documents: [], submittedAudits: [] },
    { id: 2, name: 'VDR Analysis - MSC Oscar', type: 'VDR', 'company': 'MSC Cargo', ship: 'MSC Oscar', auditor: 'Jane Smith', status: 'active', dates: '2024-09-01', template: 'vdr_analysis.xlsx', layout: 'VDR/ERNA Layout', documents: [], submittedAudits: [] },
  ],
  findings: [
    { id: 1, project: 'Annual ISM Audit - Maersk Alabama', description: 'Fire drill records for Q2 are incomplete.', status: 'open', date: '2024-07-20', due_date: '2024-08-20' },
  ],
};


const dropTables = `
    DROP TABLE IF EXISTS user_documents;
    DROP TABLE IF EXISTS login_sessions;
    DROP TABLE IF EXISTS audit_logs;
    DROP TABLE IF EXISTS findings;
    DROP TABLE IF EXISTS projects;
    DROP TABLE IF EXISTS auditees;
    DROP TABLE IF EXISTS auditors;
    DROP TABLE IF EXISTS ships;
    DROP TABLE IF EXISTS companies;
    DROP TABLE IF EXISTS users;
`;

const createTables = `
    CREATE TABLE users (
        id SERIAL PRIMARY KEY,
        username TEXT NOT NULL UNIQUE, name TEXT NOT NULL, password_hash TEXT NOT NULL,
        role TEXT NOT NULL, company TEXT
    );
    CREATE TABLE companies (
        id SERIAL PRIMARY KEY, name TEXT NOT NULL UNIQUE, address TEXT, contact TEXT,
        email TEXT, phone TEXT, status TEXT NOT NULL
    );
    CREATE TABLE ships (
        id SERIAL PRIMARY KEY, name TEXT NOT NULL, imo TEXT NOT NULL UNIQUE, type TEXT,
        company TEXT, mmsi TEXT, flag TEXT, class_society TEXT, call_sign TEXT, built_year INTEGER,
        grt TEXT, dwt TEXT, loa REAL, beam REAL, draft REAL, lat REAL, lng REAL
    );
    CREATE TABLE auditors (
        id SERIAL PRIMARY KEY, name TEXT NOT NULL UNIQUE, specialization TEXT, status TEXT NOT NULL
    );
    CREATE TABLE auditees (
        id SERIAL PRIMARY KEY, name TEXT NOT NULL UNIQUE, company TEXT NOT NULL
    );
    CREATE TABLE projects (
        id SERIAL PRIMARY KEY, name TEXT NOT NULL, type TEXT, company TEXT, ship TEXT,
        auditor TEXT, status TEXT, dates TEXT, template TEXT, layout TEXT, documents JSONB, submitted_audits JSONB
    );
    CREATE TABLE findings (
        id SERIAL PRIMARY KEY, project TEXT, description TEXT, status TEXT, date TEXT, due_date TEXT
    );
    CREATE TABLE login_sessions (
        id SERIAL PRIMARY KEY, timestamp TEXT, user_name TEXT, user_role TEXT,
        ip_address TEXT, success BOOLEAN
    );
    CREATE TABLE audit_logs (
        id SERIAL PRIMARY KEY, timestamp TEXT, event_name TEXT, user_name TEXT,
        project_name TEXT, company TEXT, score INTEGER, details TEXT
    );
    CREATE TABLE user_documents (
        id SERIAL PRIMARY KEY, name TEXT, type TEXT, size INTEGER, storage_key TEXT UNIQUE,
        uploaded_by TEXT, "timestamp" TEXT, project_id INTEGER, ship_id INTEGER, company_name TEXT
    );
`;

async function seed() {
    const client = await db.pool.connect();
    try {
        console.log('Dropping old tables...');
        await client.query(dropTables);
        console.log('Creating new tables...');
        await client.query(createTables);
        console.log('Seeding data...');

        for (const user of initialDb.users) {
            const hash = bcrypt.hashSync(user.password, 10);
            await client.query("INSERT INTO users (username, name, password_hash, role, company) VALUES ($1, $2, $3, $4, $5)", [user.username, user.name, hash, user.role, user.company]);
        }
        
        for (const c of initialDb.companies) {
            await client.query("INSERT INTO companies (id, name, address, contact, email, phone, status) VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT (id) DO NOTHING", [c.id, c.name, c.address, c.contact, c.email, c.phone, c.status]);
        }
        await client.query("SELECT setval('companies_id_seq', (SELECT MAX(id) FROM companies));");


        for (const s of initialDb.ships) {
            await client.query("INSERT INTO ships (id, name, imo, type, company, mmsi, flag, class_society, call_sign, built_year, grt, dwt, loa, beam, draft, lat, lng) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17) ON CONFLICT (id) DO NOTHING", [s.id, s.name, s.imo, s.type, s.company, s.mmsi, s.flag, s.class_society, s.call_sign, s.built_year, s.grt, s.dwt, s.loa, s.beam, s.draft, s.lat, s.lng]);
        }
        await client.query("SELECT setval('ships_id_seq', (SELECT MAX(id) FROM ships));");
        
        for (const a of initialDb.auditors) {
            await client.query("INSERT INTO auditors (id, name, specialization, status) VALUES ($1, $2, $3, $4) ON CONFLICT (id) DO NOTHING", [a.id, a.name, a.specialization, a.status]);
        }
        await client.query("SELECT setval('auditors_id_seq', (SELECT MAX(id) FROM auditors));");
        
        for (const a of initialDb.auditees) {
            await client.query("INSERT INTO auditees (id, name, company) VALUES ($1, $2, $3) ON CONFLICT (id) DO NOTHING", [a.id, a.name, a.company]);
        }
        await client.query("SELECT setval('auditees_id_seq', (SELECT MAX(id) FROM auditees));");

        for (const p of initialDb.projects) {
            await client.query("INSERT INTO projects (id, name, type, company, ship, auditor, status, dates, template, layout, documents, submitted_audits) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) ON CONFLICT (id) DO NOTHING", [p.id, p.name, p.type, p.company, p.ship, p.auditor, p.status, p.dates, p.template, p.layout, JSON.stringify(p.documents), JSON.stringify(p.submittedAudits)]);
        }
        await client.query("SELECT setval('projects_id_seq', (SELECT MAX(id) FROM projects));");

        for (const f of initialDb.findings) {
            await client.query("INSERT INTO findings (id, project, description, status, date, due_date) VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (id) DO NOTHING", [f.id, f.project, f.description, f.status, f.date, f.due_date]);
        }
        await client.query("SELECT setval('findings_id_seq', (SELECT MAX(id) FROM findings));");

        console.log('Database seeded successfully!');

    } catch (err) {
        console.error("Error seeding database:", err);
    } finally {
        client.release();
        db.pool.end();
    }
}

seed();