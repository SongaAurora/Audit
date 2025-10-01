import React, { useState, useMemo, useEffect } from 'react';
import type { AppDatabase, LoginSession, AuditLog, User, View } from '../types.ts';
import { fetchDataForUser } from '../data/api.ts';

interface LogsProps {
    user: User;
    navigateTo: (view: View, id?: number) => void;
    showNotification: (message: string) => void;
}

type CombinedLog = (LoginSession | AuditLog) & { log_type: string };

const Logs: React.FC<LogsProps> = ({ user }) => {
    const [db, setDb] = useState<AppDatabase | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [logType, setLogType] = useState('all');

    useEffect(() => {
        const loadData = async () => {
            setLoading(true);
            setError(null);
            try {
                // FIX: fetchDataForUser expects 0 arguments. The user is identified by the auth token.
                const data = await fetchDataForUser();
                setDb(data);
            } catch (err) {
                setError("Failed to load log data.");
                console.error(err);
            } finally {
                setLoading(false);
            }
        };
        loadData();
    }, [user]);

    const filteredLogs = useMemo(() => {
        if (!db) return [];
        const combined: CombinedLog[] = [
            ...(db.login_sessions || []).map(l => ({ ...l, log_type: 'Login Session' })),
            ...(db.audit_logs || []).map(l => ({ ...l, log_type: 'Audit Log' }))
        ];

        combined.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

        return combined.filter(log => {
            const matchesType = logType === 'all' || 
                (logType === 'login' && log.log_type === 'Login Session') || 
                (logType === 'audit' && log.log_type === 'Audit Log');
            
            const matchesSearch = searchTerm === '' || 
                JSON.stringify(log).toLowerCase().includes(searchTerm.toLowerCase());
            
            return matchesType && matchesSearch;
        });
    }, [db, searchTerm, logType]);
    
    if (loading) return <div className="flex justify-center items-center h-full"><div className="spinner"></div></div>;
    if (error) return <div className="text-center p-4 text-red-600">{error}</div>;

    const renderLogDetails = (log: CombinedLog) => {
        if (log.log_type === 'Login Session' && 'ip_address' in log) {
            const durationText = log.duration_minutes ? ` (Session: ${log.duration_minutes} min)` : '';
            return `IP: ${log.ip_address} - ${log.success ? 'Success' : 'Failed'}${durationText}`;
        }
        if (log.log_type === 'Audit Log' && 'event_name' in log) {
            let details = `Event: ${log.event_name.replace(/_/g, ' ')}`;
            if (log.project_name) details += ` on '${log.project_name}'`;
            if ('details' in log && log.details) details += ` - ${log.details}`;
            return details;
        }
        return 'N/A';
    }

    return (
        <div className="space-y-6">
            <h2 className="text-3xl font-bold text-slate-800">System Logs</h2>

            <div className="bg-white p-4 rounded-xl shadow-md flex items-center justify-between">
                <div className="relative flex-grow">
                    <i className="fas fa-search absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"></i>
                    <input
                        type="text"
                        placeholder="Search logs..."
                        value={searchTerm}
                        onChange={e => setSearchTerm(e.target.value)}
                        className="w-full md:w-80 pl-10 pr-4 py-2 border border-slate-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
                    />
                </div>
                 <div className="flex items-center gap-4">
                     <label htmlFor="logTypeFilter" className="text-sm font-medium text-slate-600">Log Type:</label>
                    <select
                        id="logTypeFilter"
                        value={logType}
                        onChange={e => setLogType(e.target.value)}
                        className="border border-slate-300 rounded-lg py-2 px-3 focus:ring-blue-500 focus:border-blue-500 text-sm"
                    >
                        <option value="all">All Logs</option>
                        <option value="login">Login Sessions</option>
                        <option value="audit">Audit Logs</option>
                    </select>
                </div>
            </div>

            <div className="bg-white rounded-xl shadow-md overflow-x-auto">
                <table className="w-full text-sm text-left text-slate-500">
                     <thead className="text-xs text-slate-700 uppercase bg-slate-50">
                        <tr>
                            <th className="px-6 py-3">Timestamp</th>
                            <th className="px-6 py-3">Type</th>
                            <th className="px-6 py-3">User</th>
                            <th className="px-6 py-3">Details</th>
                        </tr>
                    </thead>
                    <tbody>
                        {filteredLogs.map((log, index) => (
                            <tr key={index} className="bg-white border-b hover:bg-slate-50">
                                <td className="px-6 py-4">{new Date(log.timestamp).toLocaleString()}</td>
                                <td className="px-6 py-4">
                                    <span className={`px-2 py-1 text-xs font-semibold rounded-full ${log.log_type === 'Login Session' ? 'bg-purple-100 text-purple-800' : 'bg-teal-100 text-teal-800'}`}>
                                        {log.log_type}
                                    </span>
                                </td>
                                <td className="px-6 py-4 font-medium text-slate-800">{log.user_name}</td>
                                <td className="px-6 py-4 text-slate-600">{renderLogDetails(log)}</td>
                            </tr>
                        ))}
                         {filteredLogs.length === 0 && (
                            <tr>
                                <td colSpan={4} className="text-center py-8 text-slate-500">No logs found.</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

export default Logs;