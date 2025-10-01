import React, { useState, useMemo, useEffect, useCallback } from 'react';
import type { AppDatabase, Project, User, View } from '../types.ts';
import { fetchDataForUser } from '../data/api.ts';

const StatusBadge: React.FC<{ status: Project['status'] }> = ({ status }) => {
    const baseClasses = "px-2 py-0.5 text-xs font-medium rounded-full inline-block capitalize";
    const statusClasses = {
        active: 'bg-blue-100 text-blue-800',
        completed: 'bg-green-100 text-green-800',
        inactive: 'bg-slate-100 text-slate-800',
    };
    return <span className={`${baseClasses} ${statusClasses[status]}`}>{status}</span>;
}

interface ScheduleProps {
    user: User;
    navigateTo: (view: View, id?: number) => void;
    showNotification: (message: string) => void;
}

const Schedule: React.FC<ScheduleProps> = ({ user }) => {
    const [db, setDb] = useState<AppDatabase | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [currentDate, setCurrentDate] = useState(new Date());
    const [view, setView] = useState<'month' | 'list'>('month');

    useEffect(() => {
        const loadData = async () => {
            setLoading(true);
            setError(null);
            try {
                // FIX: fetchDataForUser expects 0 arguments. The user is identified by the auth token.
                const data = await fetchDataForUser();
                setDb(data);
            } catch (err) {
                setError("Failed to load schedule data.");
                console.error(err);
            } finally {
                setLoading(false);
            }
        };
        loadData();
    }, [user]);

    const changeDate = (amount: number) => {
        const newDate = new Date(currentDate);
        if (view === 'month') newDate.setMonth(newDate.getMonth() + amount);
        else newDate.setDate(newDate.getDate() + (amount * 7));
        setCurrentDate(newDate);
    };

    const monthViewData = useMemo(() => {
        const year = currentDate.getFullYear();
        const month = currentDate.getMonth();
        const firstDay = new Date(year, month, 1).getDay();
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        
        const daysArray = Array(firstDay).fill(null).concat(Array.from({ length: daysInMonth }, (_, i) => i + 1));

        const projectsByDate = (db?.projects || []).reduce((acc, p) => {
            if (!p.dates) return acc;
            const pDate = new Date(p.dates + 'T00:00:00');
            if(pDate.getFullYear() === year && pDate.getMonth() === month) {
                const day = pDate.getDate();
                if (!acc[day]) acc[day] = [];
                acc[day].push(p);
            }
            return acc;
        }, {} as Record<number, Project[]>);

        return { days: daysArray, projects: projectsByDate };
    }, [currentDate, db]);
    
    if (loading) return <div className="flex justify-center items-center h-full"><div className="spinner"></div></div>;
    if (error) return <div className="text-center p-4 text-red-600">{error}</div>;

    const renderMonthView = () => {
        const { days, projects } = monthViewData;
        return (
            <div className="bg-white rounded-xl shadow-md border">
                <div className="grid grid-cols-7">
                    {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
                        <div key={day} className="p-2 border-b border-r text-center font-semibold text-sm bg-slate-50">{day}</div>
                    ))}
                </div>
                <div className="grid grid-cols-7 auto-rows-[minmax(120px,auto)]">
                    {days.map((day, index) => (
                        <div key={index} className="p-1 border-b border-r overflow-y-auto">
                            <div className="font-semibold text-xs text-slate-600">{day}</div>
                            {(projects[day] || []).map(p => (
                                <div key={p.id} className="text-xs bg-blue-100 text-blue-800 p-1 rounded my-1 truncate cursor-pointer" title={`${p.name} - ${p.ship}`}>
                                    {p.name}
                                </div>
                            ))}
                        </div>
                    ))}
                </div>
            </div>
        );
    };
    
    const renderListView = () => {
        const sortedProjects = [...(db?.projects || [])]
            .filter(p => p.dates)
            .sort((a,b) => new Date(a.dates).getTime() - new Date(b.dates).getTime());
        
        return (
             <div className="bg-white rounded-xl shadow-md overflow-x-auto">
                <table className="w-full text-sm text-left text-slate-500">
                    <thead className="text-xs text-slate-700 uppercase bg-slate-50">
                        <tr>
                            <th className="px-6 py-3">Date</th>
                            <th className="px-6 py-3">Project</th>
                            <th className="px-6 py-3">Ship</th>
                            <th className="px-6 py-3">Auditor</th>
                            <th className="px-6 py-3">Status</th>
                        </tr>
                    </thead>
                    <tbody>
                        {sortedProjects.map(p => (
                             <tr key={p.id} className="bg-white border-b hover:bg-slate-50">
                                <td className="px-6 py-4">{new Date(p.dates + 'T00:00:00').toLocaleDateString()}</td>
                                <td className="px-6 py-4 font-medium text-slate-900">{p.name}</td>
                                <td className="px-6 py-4">{p.ship}</td>
                                <td className="px-6 py-4">{p.auditor}</td>
                                <td className="px-6 py-4"><StatusBadge status={p.status}/></td>
                             </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        )
    }

    return (
        <div className="space-y-6">
            <h2 className="text-3xl font-bold text-slate-800">Audit Schedule</h2>
            <div className="bg-white p-4 rounded-xl shadow-md flex justify-between items-center">
                <div className="flex items-center gap-2">
                    <button onClick={() => changeDate(-1)} className="px-3 py-1 border rounded-lg hover:bg-slate-100"><i className="fas fa-chevron-left"></i></button>
                    <button onClick={() => setCurrentDate(new Date())} className="px-3 py-1 border rounded-lg hover:bg-slate-100 font-medium">Today</button>
                    <button onClick={() => changeDate(1)} className="px-3 py-1 border rounded-lg hover:bg-slate-100"><i className="fas fa-chevron-right"></i></button>
                    <h3 className="text-lg font-semibold ml-4">
                        {currentDate.toLocaleString('default', { month: 'long', year: 'numeric' })}
                    </h3>
                </div>
                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
                    <button onClick={() => setView('month')} className={`px-3 py-1 text-sm rounded-md ${view === 'month' ? 'bg-white shadow-sm font-medium' : ''}`}>Month</button>
                    <button onClick={() => setView('list')} className={`px-3 py-1 text-sm rounded-md ${view === 'list' ? 'bg-white shadow-sm font-medium' : ''}`}>List</button>
                </div>
            </div>
            {view === 'month' && renderMonthView()}
            {view === 'list' && renderListView()}
        </div>
    );
};

export default Schedule;