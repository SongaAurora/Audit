import React, { useMemo, useEffect, useRef, useState } from 'react';
import type { AppDatabase, Project, Ship, User, View } from '../types.ts';
import { fetchDataForUser } from '../data/api.ts';

// @ts-ignore - L is globally available via script tag in index.html
declare const L: any;

const StatCard: React.FC<{ title: string; value: string | number; icon: string; color: string; }> = ({ title, value, icon, color }) => (
    <div className="bg-white p-4 rounded-xl shadow-md flex items-center gap-4 transition-transform transform hover:-translate-y-1">
        <div className={`w-12 h-12 rounded-lg flex items-center justify-center text-white text-xl ${color}`}>
            <i className={`fas ${icon}`}></i>
        </div>
        <div>
            <p className="text-sm font-medium text-slate-500">{title}</p>
            <p className="text-2xl font-bold text-slate-800">{value}</p>
        </div>
    </div>
);

const DashboardCard: React.FC<{ title: string; children: React.ReactNode; className?: string }> = ({ title, children, className = '' }) => (
    <div className={`bg-white p-4 sm:p-6 rounded-xl shadow-md flex flex-col ${className}`}>
        <h3 className="text-base sm:text-lg font-semibold text-slate-800 mb-4">{title}</h3>
        <div className="flex-grow">
            {children}
        </div>
    </div>
);

// Helper component for ship details panel
const DetailItem: React.FC<{ label: string; value: React.ReactNode }> = ({ label, value }) => (
    <div>
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{label}</p>
        <p className="text-slate-800 font-medium">{value || 'N/A'}</p>
    </div>
);

// Ship details display panel component
const ShipDetailsPanel: React.FC<{ ship: Ship }> = ({ ship }) => (
    <div className="mt-4 p-4 bg-slate-50 rounded-lg border border-slate-200 animate-fade-in">
        <h4 className="font-bold text-lg text-slate-800 mb-3">Vessel Details: {ship.name}</h4>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-6 gap-y-4">
            <DetailItem label="IMO Number" value={ship.imo} />
            <DetailItem label="Ship Type" value={ship.type} />
            <DetailItem label="Company" value={ship.company} />
            <DetailItem label="MMSI" value={ship.mmsi} />
            <DetailItem label="Flag" value={ship.flag} />
            <DetailItem label="Class" value={ship.class} />
            <DetailItem label="Call Sign" value={ship.callSign} />
            <DetailItem label="Built Year" value={ship.builtYear} />
            <DetailItem label="GRT" value={ship.grt} />
            <DetailItem label="DWT" value={ship.dwt} />
            <DetailItem label="LOA" value={ship.loa} />
            <DetailItem label="Beam" value={ship.beam} />
        </div>
        <style>{`
        @keyframes fade-in {
          0% { opacity: 0; transform: translateY(-10px); }
          100% { opacity: 1; transform: translateY(0); }
        }
        .animate-fade-in { animation: fade-in 0.3s ease-out forwards; }
      `}</style>
    </div>
);


interface DashboardProps {
  user: User;
  navigateTo: (view: View, id?: number) => void;
  showNotification: (message: string) => void;
}

const Dashboard: React.FC<DashboardProps> = ({ user }) => {
    const [db, setDb] = useState<AppDatabase | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const mapContainerRef = useRef<HTMLDivElement>(null);
    const mapRef = useRef<any>(null);
    const shipMarkersRef = useRef<Record<number, any>>({});
    
    const [searchTerm, setSearchTerm] = useState('');
    const [foundShip, setFoundShip] = useState<Ship | null>(null);
    const [searchError, setSearchError] = useState<string | null>(null);

    useEffect(() => {
        const loadData = async () => {
            setLoading(true);
            setError(null);
            try {
                const data = await fetchDataForUser();
                setDb(data);
            } catch (err) {
                if (err instanceof TypeError && err.message === 'Failed to fetch') {
                    setError('Could not connect to the backend server. Please ensure it is running.');
                } else {
                    setError(`Failed to load dashboard data: ${(err as Error).message}`);
                }
                console.error(err);
            } finally {
                setLoading(false);
            }
        };
        loadData();
    }, [user]);

    const { 
        projectStatusCounts, 
        openFindings, 
        activeAuditors,
        activeProjectsWithProgress 
    } = useMemo(() => {
        if (!db) return { projectStatusCounts: { active: 0, completed: 0, inactive: 0 }, openFindings: 0, activeAuditors: 0, activeProjectsWithProgress: [] };

        const projects = db.projects || [];
        const findings = db.findings || [];
        const auditors = db.auditors || [];

        const statusCounts = projects.reduce((acc, p) => {
            acc[p.status] = (acc[p.status] || 0) + 1;
            return acc;
        }, { active: 0, completed: 0, inactive: 0 } as Record<Project['status'], number>);

        const activeProjs = projects
            .filter(p => p.status === 'active')
            .map(p => ({ ...p, progress: Math.floor(Math.random() * (80 - 20 + 1) + 20) }));

        return {
            projectStatusCounts: statusCounts,
            openFindings: findings.filter(f => f.status === 'open').length,
            activeAuditors: auditors.filter(a => a.status === 'active').length,
            activeProjectsWithProgress: activeProjs,
        };
    }, [db]);
    
    const recentActivity = useMemo(() => {
        if (!db) return [];
        const allActivity = [
            ...(db.audit_logs || []).map(log => ({ type: 'audit', ...log })),
            ...(db.login_sessions || []).filter(log => log.success).map(log => ({ type: 'login', ...log }))
        ];
        return allActivity
            .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
            .slice(0, 5);
    }, [db]);

    useEffect(() => {
        if (!mapContainerRef.current || !db || mapRef.current) return;

        mapRef.current = L.map(mapContainerRef.current).setView([20, 10], 2.5);

        const openStreetMap = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        });

        const satellite = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
            attribution: 'Tiles &copy; Esri'
        });

        openStreetMap.addTo(mapRef.current);

        const openSeaMap = L.tileLayer('https://tiles.openseamap.org/seamark/{z}/{x}/{y}.png', {
            attribution: 'Map data: &copy; <a href="http://www.openseamap.org">OpenSeaMap</a> contributors'
        }).addTo(mapRef.current);

        const baseMaps = {
            "Street Map": openStreetMap,
            "Satellite": satellite
        };
        const overlayMaps = {
            "Sea Marks": openSeaMap
        };

        L.control.layers(baseMaps, overlayMaps).addTo(mapRef.current);

        db.ships.forEach(ship => {
            if (ship.lat && ship.lng) {
                const marker = L.marker([ship.lat, ship.lng])
                    .addTo(mapRef.current)
                    .bindPopup(`<b>${ship.name}</b><br>IMO: ${ship.imo}`);
                shipMarkersRef.current[ship.id] = marker;
            }
        });

        setTimeout(() => mapRef.current.invalidateSize(), 0);

        return () => {
            if (mapRef.current) {
                mapRef.current.remove();
                mapRef.current = null;
            }
        };
    }, [db]);
    
    const handleSearch = (e: React.FormEvent) => {
        e.preventDefault();
        if (!db) return;
        setSearchError(null);
        setFoundShip(null);

        if (!searchTerm.trim()) {
            setSearchError("Please enter a ship name or IMO number.");
            return;
        }

        const lowerCaseSearchTerm = searchTerm.toLowerCase().trim();
        const result = db.ships.find(s => 
            s.name.toLowerCase().includes(lowerCaseSearchTerm) || 
            s.imo.includes(lowerCaseSearchTerm)
        );

        if (result) {
            setFoundShip(result);
            if (result.lat && result.lng && mapRef.current) {
                mapRef.current.flyTo([result.lat, result.lng], 10);
                const marker = shipMarkersRef.current[result.id];
                if (marker) {
                    setTimeout(() => marker.openPopup(), 300);
                }
            } else {
                setSearchError("Ship found, but it has no location data on the map.");
            }
        } else {
            setSearchError("No ship found matching your search.");
        }
    };
    
    const clearSearch = () => {
        setSearchTerm('');
        setFoundShip(null);
        setSearchError(null);
        if (mapRef.current) {
            mapRef.current.flyTo([20, 10], 2.5); // Reset view
        }
    };

    if (loading) {
        return <div className="flex items-center justify-center h-full"><div className="spinner"></div></div>;
    }
    
    if (error || !db) {
        return <div className="p-8 text-center text-red-600 bg-red-50 rounded-lg">{error || "No data available."}</div>;
    }

    const totalProjects = db.projects?.length || 0;

    return (
        <div className="space-y-6">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-800">Dashboard</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                <StatCard title="Total Projects" value={totalProjects} icon="fa-project-diagram" color="bg-blue-500" />
                <StatCard title="Open Findings" value={openFindings} icon="fa-exclamation-triangle" color="bg-red-500" />
                <StatCard title="Total Ships" value={db.ships?.length || 0} icon="fa-ship" color="bg-teal-500" />
                <StatCard title="Active Auditors" value={activeAuditors} icon="fa-user-tie" color="bg-violet-500" />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 space-y-6">
                    <DashboardCard title="Live Fleet Map">
                        <form onSubmit={handleSearch} className="flex flex-wrap items-start gap-2 mb-4">
                            <div className="relative flex-grow min-w-[200px]">
                                 <i className="fas fa-search absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 z-10"></i>
                                <input
                                    type="text"
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    placeholder="Enter Ship Name or IMO..."
                                    className="w-full pl-9 pr-4 py-2 border border-slate-300 rounded-lg focus:ring-blue-500 focus:border-blue-500 text-sm"
                                />
                            </div>
                            <button type="submit" className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium text-sm shadow-sm">
                                Locate Ship
                            </button>
                            {foundShip && (
                                <button type="button" onClick={clearSearch} className="px-4 py-2 bg-slate-500 text-white rounded-lg hover:bg-slate-600 font-medium text-sm shadow-sm">
                                    Clear
                                </button>
                            )}
                        </form>
                        {searchError && <p className="text-red-600 text-sm mb-2 bg-red-50 p-3 rounded-lg">{searchError}</p>}
                        
                        <div ref={mapContainerRef} className="h-[400px] w-full rounded-lg z-0"></div>

                        {foundShip && <ShipDetailsPanel ship={foundShip} />}
                    </DashboardCard>
                    <DashboardCard title="Active Projects">
                        {activeProjectsWithProgress.length > 0 ? (
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead className="text-left text-slate-500">
                                        <tr>
                                            <th className="p-2 font-medium">Project Name</th>
                                            <th className="p-2 font-medium">Ship</th>
                                            <th className="p-2 font-medium">Progress</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {activeProjectsWithProgress.map(p => (
                                            <tr key={p.id} className="border-t border-slate-100">
                                                <td className="p-2 font-semibold text-slate-700">{p.name}</td>
                                                <td className="p-2 text-slate-600">{p.ship}</td>
                                                <td className="p-2">
                                                    <div className="flex items-center gap-2">
                                                        <div className="w-full bg-slate-200 rounded-full h-2">
                                                            <div className="bg-blue-500 h-2 rounded-full" style={{width: `${p.progress}%`}}></div>
                                                        </div>
                                                        <span className="text-xs font-semibold text-slate-600">{p.progress}%</span>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        ) : (
                            <p className="text-center text-slate-500 py-4">No active projects.</p>
                        )}
                    </DashboardCard>
                </div>
                
                <div className="lg:col-span-1 space-y-6">
                     <DashboardCard title="Project Status">
                        <div className="space-y-3">
                            {Object.entries(projectStatusCounts).map(([status, count]) => {
                                const percentage = totalProjects > 0 ? Math.round((Number(count) / totalProjects) * 100) : 0;
                                const colors: Record<string, string> = { active: 'bg-blue-500', completed: 'bg-green-500', inactive: 'bg-slate-400' };
                                return (
                                    <div key={status}>
                                        <div className="flex justify-between text-sm font-medium text-slate-600 mb-1">
                                            <span className="capitalize">{status}</span>
                                            <span>{count} / {totalProjects}</span>
                                        </div>
                                        <div className="w-full bg-slate-200 rounded-full h-2">
                                            <div className={`${colors[status]} h-2 rounded-full`} style={{width: `${percentage}%`}}></div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </DashboardCard>
                     <DashboardCard title="Recent Activity">
                        <div className="space-y-4">
                            {recentActivity.length > 0 ? recentActivity.map((item, index) => (
                                <div key={index} className="flex items-start gap-3">
                                    <div className={`w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center text-white ${item.type === 'audit' ? 'bg-green-500' : 'bg-blue-500'}`}>
                                        <i className={`fas ${item.type === 'audit' ? 'fa-check-circle' : 'fa-sign-in-alt'}`}></i>
                                    </div>
                                    <div className="text-sm">
                                        <p className="text-slate-700">
                                            {'project_name' in item ? 
                                            <><span className="font-semibold">{item.user_name}</span> submitted an audit for <span className="font-semibold">{item.project_name}</span>.</> :
                                            <><span className="font-semibold">{item.user_name}</span> logged in.</>
                                            }
                                        </p>
                                        <p className="text-xs text-slate-400">{new Date(item.timestamp).toLocaleString()}</p>
                                    </div>
                                </div>
                            )) : (
                                <p className="text-sm text-center text-slate-500 py-4">No recent activity.</p>
                            )}
                        </div>
                    </DashboardCard>
                </div>
            </div>
        </div>
    );
};

export default Dashboard;