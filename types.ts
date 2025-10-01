export enum View {
  DASHBOARD = 'dashboard',
  TEMPLATES = 'templates',
  PROJECTS = 'projects',
  ADD_PROJECT = 'add_project',
  AUDIT_VIEW = 'audit_view',
  SCHEDULE = 'schedule',
  SHIPS = 'ships',
  COMPANIES = 'companies',
  AUDITORS = 'auditors',
  AUDITEES = 'auditees',
  DOCUMENTS = 'documents',
  LOGS = 'logs',
  RULES = 'rules',
  PROJECT_DETAIL = 'project_detail',
  SHIP_DETAIL = 'ship_detail',
  COMPANY_DETAIL = 'company_detail',
}

export interface User {
  username: string;
  name: string;
  role: 'admin' | 'auditor' | 'auditee' | 'company' | 'ship';
  company?: string; // Used for company and auditee roles to filter data
}

export interface UserCredentials {
  username: string;
  password?: string;
  role: User['role'];
  name: string; // Corresponds to Auditor name, Company name, etc.
  company?: string;
}

export const MOCK_USER: User = {
  username: 'admin',
  name: 'Admin User',
  role: 'admin',
};

export interface ProjectDocument {
  name: string;
  type: string;
  storageKey: string;
}

export interface SubmittedAudit {
  timestamp: string;
  auditorName: string;
  templateName: string;
  sheetName: string;
  completedChecklist: ChecklistItem[];
  findingsAtSubmission: Finding[];
  score: number;
}

export interface Project {
  id: number;
  name: string;
  type: string;
  company: string;
  ship: string;
  auditor: string;
  status: 'active' | 'completed' | 'inactive';
  dates: string;
  template: string;
  layout: string;
  submittedAudits: SubmittedAudit[];
  documents: ProjectDocument[];
}

export interface Finding {
    id: number;
    project: string;
    description: string;
    status: 'open' | 'closed';
    date: string;
    dueDate: string;
}

export interface Company {
    id: number;
    name: string;
    address?: string;
    contact?: string;
    email: string;
    phone?: string;
    status: 'active' | 'inactive';
}

export interface Ship {
    id: number;
    name: string;
    imo: string;
    type?: string;
    company: string;
    mmsi?: string;
    flag?: string;
    class?: string;
    callSign?: string;
    builtYear?: number;
    grt?: string;
    dwt?: string;
    loa?: number;
    beam?: number;
    draft?: number;
    lat?: number;
    lng?: number;
}

export interface Auditor {
    id: number;
    name: string;
    specialization?: string;
    status: 'active' | 'inactive';
}

export interface Auditee {
    id: number;
    name: string;
    company: string;
}

export interface LoginSession {
    id: number;
    timestamp: string;
    user_name: string;
    user_role: string;
    ip_address: string;
    success: boolean;
    duration_minutes?: number;
}

export interface AuditLog {
    id: number;
    timestamp: string;
    event_name: string;
    user_name: string;
    project_name: string;
    company: string;
    score: number;
    details?: string;
}

export interface UserDocument {
  id: number;
  name: string;
  type: string;
  size: number;
  storageKey: string;
  uploadedBy: string; // username
  timestamp: string;
  // Optional associations
  projectId?: number;
  shipId?: number;
  companyName?: string;
}


export interface AppDatabase {
    users: UserCredentials[];
    projects: Project[];
    findings: Finding[];
    companies: Company[];
    ships: Ship[];
    auditors: Auditor[];
    auditees: Auditee[];
    login_sessions: LoginSession[];
    audit_logs: AuditLog[];
    user_documents: UserDocument[];
}

export interface ChecklistItem {
  id: number;
  serial: string;
  text: string;
  references: string;
  status: 'Compliant' | 'Mostly Compliant' | 'Non Compliant' | 'NA' | null;
  findingType: 'Best Practice' | 'Recommendation' | 'Observation' | 'NTR' | null;
  auditorRemarks: string;
  referenceLink: string;
  imageData?: { name: string; storageKey: string; type: string }[];
}

export interface TemplateData {
  name: string;
  sheetNames: string[];
  sheetsData: {
    [key: string]: ChecklistItem[];
  };
  error?: string;
}

export interface Document {
  path: string;
  name: string;
}