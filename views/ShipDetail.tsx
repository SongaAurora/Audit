import React, { useMemo, useState, useEffect } from 'react';
// Fix: Changed 'import type' to 'import' for 'View' enum to allow its use as a value.
import { View, type AppDatabase, type Ship, type Project, type User } from '../types.ts';
import { fetchDataForUser } from '../data/api.ts';

const DetailGrid: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-x-8 gap-y-6">{children}</div>
);

const MeterToFeet: React.FC<{ value?: number }> = ({ value }) => {
    if (value === undefined || value === null || isNaN(value)) return <>N/A</>;
    const feet = (value * 3.28084).toFixed(2);
    return <>{`${value}m / ${feet}ft`}</>;
};

const DetailItem: React.FC<{ label: string; value: React.ReactNode }> = ({ label, value }) => (
    <div>
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <p className="text-lg text-slate-800 font-medium">{value || 'N/A'}</p>
    </div>
);

const StatusBadge: React.FC<{ status: Project['status'] }> = ({ status }) => {
    const baseClasses = "px-3 py-1 text-xs font-semibold rounded-full inline-block capitalize";
    const statusClasses = {
        active: 'bg-blue-100 text-blue-800',
        completed: 'bg-green-100 text-green-800',
        inactive: 'bg-slate-100 text-slate-800',
    };
    return <span className={`${baseClasses} ${statusClasses[status]}`}>{status}</span>;
}

interface ShipDetailProps {
    user: User;
    shipId: number;
    navigateTo: (view: View, id?: number) => void;
}

const ShipDetail: React.FC<ShipDetailProps> = ({ user, shipId, navigateTo }) => {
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
                setError("Failed to load ship details.");
                console.error(err);
            } finally {
                setLoading(false);
            }
        };
        loadData();
    }, [user]);

    const ship = useMemo(() => {
        return db?.ships.find(s => s.id === shipId);
    }, [db, shipId]);

    const relatedProjects = useMemo(() => {
        if (!ship) return [];
        return (db?.projects || []).filter(p => p.ship === ship.name);
    }, [db, ship]);
    
    if (loading) return <div className="flex justify-center items-center h-full"><div className="spinner"></div></div>;
    if (error || !ship) return <div className="text-center p-4 text-red-600">{error || 'Ship not found.'}</div>;

    return (
        <div className="space-y-6">
            <div className="flex items-center gap-4">
                <button onClick={() => navigateTo(View.SHIPS)} className="bg-white border border-slate-300 text-slate-700 font-medium h-10 w-10 rounded-lg hover:bg-slate-100 flex items-center justify-center">
                    <i className="fas fa-arrow-left"></i>
                </button>
                <h2 className="text-3xl font-bold text-slate-800">{ship.name} (IMO: {ship.imo})</h2>
            </div>
            
            <div className="bg-white p-6 rounded-xl shadow-md border">
                <DetailGrid>
                    <DetailItem label="Type" value={ship.type} />
                    <DetailItem label="Company" value={ship.company} />
                    <DetailItem label="MMSI" value={ship.mmsi} />
                    <DetailItem label="Call Sign" value={ship.callSign} />
                    <DetailItem label="Flag" value={ship.flag} />
                    <DetailItem label="Built Year" value={ship.builtYear} />
                    <DetailItem label="Class" value={ship.class} />
                    <DetailItem label="GRT / DWT" value={`${ship.grt} / ${ship.dwt}`} />
                    <DetailItem label="Length Overall" value={<MeterToFeet value={ship.loa} />} />
                    <DetailItem label="Beam" value={<MeterToFeet value={ship.beam} />} />
                    <DetailItem label="Draft" value={<MeterToFeet value={ship.draft} />} />
                </DetailGrid>
            </div>

            <div className="bg-white rounded-xl shadow-md border">
                <h3 className="text-xl font-bold text-slate-800 p-6 border-b">Related Projects ({relatedProjects.length})</h3>
                {relatedProjects.length > 0 ? (
                     <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left">
                           <thead className="text-xs text-slate-700 uppercase bg-slate-50">
                                <tr>
                                    <th className="px-6 py-3">Project</th>
                                    <th className="px-6 py-3">Company</th>
                                    <th className="px-6 py-3">Auditor</th>
                                    <th className="px-6 py-3">Status</th>
                                    <th className="px-6 py-3">Date</th>
                                </tr>
                            </thead>
                            <tbody>
                                {relatedProjects.map(p => (
                                    <tr key={p.id} className="border-b">
                                        <td className="px-6 py-4 font-medium">{p.name}</td>
                                        <td className="px-6 py-4">{p.company}</td>
                                        <td className="px-6 py-4">{p.auditor}</td>
                                        <td className="px-6 py-4"><StatusBadge status={p.status} /></td>
                                        <td className="px-6 py-4">{p.dates}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    <p className="text-center text-slate-500 p-8">No projects are associated with this ship.</p>
                )}
            </div>
        </div>
    );
};

export default ShipDetail;