import React, { useState, useMemo, useEffect, useCallback } from 'react';
// Fix: Changed 'import type' to 'import' for 'View' enum to allow its use as a value.
import { View, type Project, type AppDatabase, type User } from '../types.ts';
import { GenericTable, Column } from '../components/GenericTable.tsx';
import FormModal, { type FormField } from '../components/FormModal.tsx';
import { fetchDataForUser, saveItem, deleteItem } from '../data/api.ts';

const StatusBadge: React.FC<{ status: Project['status'] }> = ({ status }) => {
    const baseClasses = "px-3 py-1 text-xs font-semibold rounded-full inline-block capitalize";
    const statusClasses = {
        active: 'bg-blue-100 text-blue-800',
        completed: 'bg-green-100 text-green-800',
        inactive: 'bg-slate-100 text-slate-800',
    };
    return <span className={`${baseClasses} ${statusClasses[status]}`}>{status}</span>;
}

interface ProjectsProps {
    user: User;
    navigateTo: (view: View, id?: number) => void;
    showNotification: (message: string) => void;
}

const Projects: React.FC<ProjectsProps> = ({ user, navigateTo, showNotification }) => {
    const [db, setDb] = useState<AppDatabase | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingProject, setEditingProject] = useState<Project | null>(null);
    const [modalData, setModalData] = useState<Partial<Project>>({});

    const loadData = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const data = await fetchDataForUser();
            setDb(data);
        } catch (err) {
            if (err instanceof TypeError && err.message === 'Failed to fetch') {
                setError('Could not connect to the backend server. Please ensure it is running.');
            } else {
                setError(`Failed to load project data: ${(err as Error).message}`);
            }
            console.error(err);
        } finally {
            setLoading(false);
        }
    }, [user]);

    useEffect(() => {
        loadData();
    }, [loadData]);
    
    const handleEdit = (project: Project) => {
        setEditingProject(project);
        setModalData(project);
        setIsModalOpen(true);
    }

    const handleCloseModal = () => {
        setIsModalOpen(false);
        setEditingProject(null);
        setModalData({});
    }

    const handleSave = async (data: Record<string, any>) => {
        try {
            await saveItem('projects', data as Project);
            showNotification('Project saved successfully!');
            loadData(); // Refresh data
        } catch (err) {
            showNotification('Error saving project.');
        }
    }
    
    const handleDelete = async (id: number) => {
        if (window.confirm("Are you sure you want to delete this project?")) {
            try {
                await deleteItem('projects', id);
                showNotification('Project deleted successfully!');
                loadData(); // Refresh data
            } catch (err) {
                 showNotification('Error deleting project.');
            }
        }
    }

    // Reset ship selection if company changes and current ship is no longer valid
    useEffect(() => {
        if (modalData.company && db) {
            const availableShips = db.ships.filter(s => s.company === modalData.company);
            const isShipValid = availableShips.some(s => s.name === modalData.ship);
            if (!isShipValid) {
                setModalData(prev => ({...prev, ship: availableShips[0]?.name || ''}));
            }
        }
    }, [modalData.company, db]);

    const formFields: FormField[] = useMemo(() => {
        if (!db) return [];
        const availableShips = modalData.company 
            ? db.ships.filter(s => s.company === modalData.company) 
            : db.ships;

        return [
            { name: 'name', label: 'Project Name', type: 'text', required: true },
            { name: 'type', label: 'Type', type: 'select', options: ['ISM/ISPS', 'VDR', 'PSC', 'SIRE'] },
            { name: 'company', label: 'Company', type: 'select', options: db.companies.map(c => c.name), required: true },
            { name: 'ship', label: 'Ship', type: 'select', options: availableShips.map(s => s.name), required: true },
            { name: 'auditor', label: 'Auditor', type: 'select', options: db.auditors.map(a => a.name), required: true },
            { name: 'dates', label: 'Date', type: 'date', required: true },
            { name: 'status', label: 'Status', type: 'select', options: ['active', 'completed', 'inactive'] },
            { name: 'template', label: 'Template', type: 'text', placeholder: 'e.g., erna.xlsx' },
            { name: 'layout', label: 'Layout', type: 'text', placeholder: 'e.g., Inspection Layout' },
        ];
    }, [modalData.company, db]);


    const columns: Column<Project>[] = [
        { key: 'name', header: 'Project Name' },
        { key: 'ship', header: 'Ship' },
        { key: 'auditor', header: 'Auditor' },
        { key: 'status', header: 'Status' },
        { key: 'dates', header: 'Date' },
        { key: 'actions', header: 'Actions' },
    ];
    
    if (loading) return <div className="flex justify-center items-center h-full"><div className="spinner"></div></div>;
    if (error) return <div className="text-center p-4 text-red-600 bg-red-50 rounded-lg">{error}</div>;

    return (
        <>
            <GenericTable<Project>
                title="Projects"
                collectionName="projects"
                data={db?.projects || []}
                columns={columns}
                onAddNew={user?.role === 'admin' ? () => navigateTo(View.ADD_PROJECT) : undefined}
                onRowClick={(project) => navigateTo(View.PROJECT_DETAIL, project.id)}
                renderRow={(project) => {
                    const isOwner = user.role === 'admin' || project.auditor === user.name;
                    return (
                        <>
                            <td className="px-6 py-4 font-medium text-slate-900">{project.name}</td>
                            <td className="px-6 py-4">{project.ship}</td>
                            <td className="px-6 py-4">{project.auditor}</td>
                            <td className="px-6 py-4"><StatusBadge status={project.status} /></td>
                            <td className="px-6 py-4">{project.dates}</td>
                            <td className="px-6 py-4">
                                <div className="flex gap-2">
                                    <button
                                        onClick={(e) => { e.stopPropagation(); handleEdit(project); }}
                                        className={`text-blue-600 ${isOwner ? 'hover:text-blue-800' : 'opacity-30 cursor-not-allowed'}`}
                                        disabled={!isOwner}
                                        title={isOwner ? 'Edit project' : 'You can only edit projects assigned to you'}
                                    >
                                        <i className="fas fa-pencil-alt"></i>
                                    </button>
                                    <button
                                        onClick={(e) => { e.stopPropagation(); handleDelete(project.id); }}
                                        className={`text-red-600 ${isOwner ? 'hover:text-red-800' : 'opacity-30 cursor-not-allowed'}`}
                                        disabled={!isOwner}
                                        title={isOwner ? 'Delete project' : 'You can only delete projects assigned to you'}
                                    >
                                        <i className="fas fa-trash-alt"></i>
                                    </button>
                                </div>
                            </td>
                        </>
                    );
                }}
            />
            {db && (
                <FormModal
                    isOpen={isModalOpen}
                    onClose={handleCloseModal}
                    onSave={handleSave}
                    fields={formFields}
                    initialData={editingProject}
                    formData={modalData}
                    onFormDataChange={setModalData}
                    title={editingProject ? 'Edit Project' : 'Add New Project'}
                />
            )}
        </>
    );
};

export default Projects;