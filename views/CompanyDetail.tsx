import React, { useMemo, useState, useEffect } from 'react';
// Fix: Changed 'import type' to 'import' for 'View' enum to allow its use as a value.
import { View, type AppDatabase, type Company, type Project, type Finding, type User } from '../types.ts';
import { fetchDataForUser } from '../data/api.ts';

const DetailItem: React.FC<{ label: string; value: React.ReactNode }> = ({ label, value }) => (
    <div>
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <p className="text-lg text-slate-800 font-medium">{value || 'N/A'}</p>
    </div>
);

const StatusBadge: React.FC<{ status: Project['status'] }> = ({ status }) => {
    const statusClasses: Record<string, string> = {
        active: 'bg-blue-100 text-blue-800',
        completed: 'bg-green-100 text-green-800',
        inactive: 'bg-slate-100 text-slate-800',
    };
    return <span className={`px-3 py-1 text-xs font-semibold rounded-full inline-block capitalize ${statusClasses[status]}`}>{status}</span>;
}

interface CompanyDetailProps {
    user: User;
    companyId: number;
    navigateTo: (view: View, id?: number) => void;
}

const CompanyDetail: React.FC<CompanyDetailProps> = ({ user, companyId, navigateTo }) => {
    const [db, setDb] = useState<AppDatabase | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    
    useEffect(() => {
        const loadData = async () => {
            setLoading(true);
            setError(null);
            try {
                // FIX: fetchDataForUser expects 0 arguments. The user is identified by the auth token.
                const data = await fetchDataForUser();
                setDb(data);
            } catch (err) {
                setError("Failed to load company details.");
                console.error(err);
            } finally {
                setLoading(false);
            }
        };
        loadData();
    }, [user]);

    const company = useMemo(() => {
        return db?.companies.find(c => c.id === companyId);
    }, [db, companyId]);

    const associatedProjects = useMemo(() => {
        if (!company) return [];
        return (db?.projects || []).filter(p => p.company === company.name);
    }, [db, company]);
    
    const aggregatedFindings = useMemo(() => {
        if (!db) return [];
        const projectNames = new Set(associatedProjects.map(p => p.name));
        return (db.findings || []).filter(f => projectNames.has(f.project));
    }, [db, associatedProjects]);
    
    if (loading) return <div className="flex justify-center items-center h-full"><div className="spinner"></div></div>;
    if (error || !company) return <div className="text-center p-4 text-red-600">{error || 'Company not found.'}</div>;

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <div className="flex items-center gap-4">
                    <button onClick={() => navigateTo(View.COMPANIES)} className="bg-white border border-slate-300 text-slate-700 font-medium h-10 w-10 rounded-lg hover:bg-slate-100 flex items-center justify-center">
                        <i className="fas fa-arrow-left"></i>
                    </button>
                    <h2 className="text-3xl font-bold text-slate-800">{company.name}</h2>
                </div>
                <button onClick={() => navigateTo(View.ADD_PROJECT)} className="bg-blue-600 text-white font-medium px-4 py-2 rounded-lg shadow-sm hover:bg-blue-700 flex items-center gap-2">
                    <i className="fas fa-plus"></i> New Project for this Company
                </button>
            </div>
            
            <div className="bg-white p-6 rounded-xl shadow-md border grid grid-cols-1 md:grid-cols-3 gap-6">
                <DetailItem label="Contact Person" value={company.contact} />
                <DetailItem label="Email" value={company.email} />
                <DetailItem label="Phone" value={company.phone} />
                <DetailItem label="Address" value={company.address} />
            </div>

            <div className="bg-white rounded-xl shadow-md border">
                 <h3 className="text-xl font-bold text-slate-800 p-6 border-b">Associated Projects ({associatedProjects.length})</h3>
                 {associatedProjects.length > 0 ? (
                     <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left">
                           <thead className="text-xs text-slate-700 uppercase bg-slate-50">
                                <tr>
                                    <th className="px-6 py-3">Project</th>
                                    <th className="px-6 py-3">Ship</th>
                                    <th className="px-6 py-3">Auditor</th>
                                    <th className="px-6 py-3">Status</th>
                                    <th className="px-6 py-3">Date</th>
                                </tr>
                            </thead>
                            <tbody>
                                {associatedProjects.map(p => (
                                    <tr key={p.id} className="border-b">
                                        <td className="px-6 py-4 font-medium">{p.name}</td>
                                        <td className="px-6 py-4">{p.ship}</td>
                                        <td className="px-6 py-4">{p.auditor}</td>
                                        <td className="px-6 py-4"><StatusBadge status={p.status} /></td>
                                        <td className="px-6 py-4">{p.dates}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    <p className="text-center text-slate-500 p-8">No projects are associated with this company.</p>
                )}
            </div>

             <div className="bg-white rounded-xl shadow-md border">
                 <h3 className="text-xl font-bold text-slate-800 p-6 border-b">Aggregated Findings ({aggregatedFindings.length})</h3>
                 {aggregatedFindings.length > 0 ? (
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left">
                           <thead className="text-xs text-slate-700 uppercase bg-slate-50">
                                <tr>
                                    <th className="px-6 py-3">Project</th>
                                    <th className="px-6 py-3">Description</th>
                                    <th className="px-6 py-3">Due Date</th>
                                </tr>
                            </thead>
                            <tbody>
                                {aggregatedFindings.map(f => (
                                    <tr key={f.id} className="border-b">
                                        <td className="px-6 py-4 font-medium">{f.project}</td>
                                        <td className="px-6 py-4">{f.description}</td>
                                        <td className="px-6 py-4">{f.dueDate}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                 ) : (
                    <p className="text-center text-slate-500 p-8">No findings recorded for any projects from this company.</p>
                 )}
            </div>
        </div>
    );
};

export default CompanyDetail;