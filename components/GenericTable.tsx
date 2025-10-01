import React, { useState, useMemo } from 'react';

export interface Column<T> {
    key: keyof T | 'actions' | 'projectCount' | 'assignedProjects';
    header: string;
}

interface GenericTableProps<T> {
    title: string;
    collectionName: string;
    data: T[];
    columns: Column<T>[];
    renderRow: (item: T) => React.ReactNode;
    onAddNew?: () => void;
    onRowClick?: (item: T) => void;
}

export const GenericTable = <T extends { id: number }>({ title, data, columns, renderRow, onAddNew, onRowClick }: GenericTableProps<T>) => {
    const [searchTerm, setSearchTerm] = useState('');

    const filteredData = useMemo(() => {
        return data.filter(item => {
            return searchTerm === '' || Object.values(item).some(val =>
                String(val).toLowerCase().includes(searchTerm.toLowerCase())
            );
        });
    }, [data, searchTerm]);

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <h2 className="text-3xl font-bold text-slate-800">{title}</h2>
                 {onAddNew && (
                    <button 
                        onClick={onAddNew}
                        className="bg-blue-600 text-white font-medium px-4 py-2 rounded-lg shadow-sm hover:bg-blue-700 transition-colors flex items-center gap-2"
                    >
                        <i className="fas fa-plus"></i>
                        Add New
                    </button>
                 )}
            </div>

            <div className="bg-white p-4 rounded-xl shadow-md">
                 <div className="relative flex-grow">
                    <i className="fas fa-search absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"></i>
                    <input
                        type="text"
                        placeholder={`Search ${title.toLowerCase()}...`}
                        value={searchTerm}
                        onChange={e => setSearchTerm(e.target.value)}
                        className="w-full md:w-80 pl-10 pr-4 py-2 border border-slate-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
                    />
                </div>
            </div>
            
            <div className="bg-white rounded-xl shadow-md overflow-x-auto">
                <table className="w-full text-sm text-left text-slate-500">
                    <thead className="text-xs text-slate-700 uppercase bg-slate-50">
                        <tr>
                            {columns.map(col => <th key={String(col.key)} scope="col" className="px-6 py-3">{col.header}</th>)}
                        </tr>
                    </thead>
                    <tbody>
                        {filteredData.map((item) => (
                            <tr key={item.id} className={`bg-white border-b hover:bg-slate-50 ${onRowClick ? 'cursor-pointer' : ''}`} onClick={() => onRowClick && onRowClick(item)}>
                                {renderRow(item)}
                            </tr>
                        ))}
                    </tbody>
                </table>
                 {filteredData.length === 0 && (
                    <div className="text-center py-8 text-slate-500">
                        No items found.
                    </div>
                )}
            </div>
        </div>
    );
};