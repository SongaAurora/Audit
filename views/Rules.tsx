import React from 'react';

const RIGHTS_MAPPING = {
    MANAGE_USERS: { value: 1, label: 'Manage Users' },
    MANAGE_SHIPS: { value: 2, label: 'Manage Ships' },
    ASSIGN_SHIP_DOCS: { value: 4, label: 'Assign Ship Documents' },
    CREATE_AUDIT: { value: 8, label: 'Create Audit' },
    EDIT_RUNNING_AUDIT: { value: 16, label: 'Edit Running Audit' },
    SUBMIT_AUDIT: { value: 32, label: 'Submit Audit' },
    VIEW_REPORTS: { value: 512, label: 'View Reports' },
    VIEW_COMPANY_LOGS: { value: 128, label: 'View Company Logs' },
};

const DEFAULT_ROLE_RIGHTS: Record<string, number> = {
    admin: Object.values(RIGHTS_MAPPING).reduce((sum, right) => sum + right.value, 0),
    auditor: RIGHTS_MAPPING.CREATE_AUDIT.value | RIGHTS_MAPPING.EDIT_RUNNING_AUDIT.value | RIGHTS_MAPPING.SUBMIT_AUDIT.value | RIGHTS_MAPPING.VIEW_REPORTS.value,
    auditee: RIGHTS_MAPPING.VIEW_REPORTS.value,
    company: RIGHTS_MAPPING.VIEW_REPORTS.value | RIGHTS_MAPPING.VIEW_COMPANY_LOGS.value | RIGHTS_MAPPING.ASSIGN_SHIP_DOCS.value,
};

const RoleCard: React.FC<{ role: string, mask: number }> = ({ role, mask }) => (
    <div className="bg-white p-6 rounded-xl shadow-md border">
        <h3 className="text-xl font-bold capitalize text-blue-600 mb-4">{role}</h3>
        <ul className="space-y-2">
            {Object.values(RIGHTS_MAPPING).map(right => (
                <li key={right.value} className={`flex items-center gap-3 ${ (mask & right.value) ? 'text-slate-700' : 'text-slate-400 line-through'}`}>
                    <i className={`fas fa-check-circle ${(mask & right.value) ? 'text-green-500' : 'text-slate-300'}`}></i>
                    <span>{right.label}</span>
                </li>
            ))}
        </ul>
    </div>
);

const Rules: React.FC = () => {
    return (
        <div className="space-y-6">
            <h2 className="text-3xl font-bold text-slate-800">Access Rules & Permissions</h2>
            <p className="text-slate-600 max-w-3xl">
                This section outlines the capabilities granted to each user role. Permissions are combined to provide granular control over the application.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {Object.entries(DEFAULT_ROLE_RIGHTS).map(([role, mask]) => (
                    <RoleCard key={role} role={role} mask={mask} />
                ))}
            </div>
        </div>
    );
};

export default Rules;