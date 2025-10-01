import React, { useState, useEffect, useCallback } from 'react';
import type { AppDatabase, Auditor, User, View } from '../types.ts';
import { GenericTable, Column } from '../components/GenericTable.tsx';
import FormModal, { type FormField } from '../components/FormModal.tsx';
import Modal from '../components/Modal.tsx';
import { fetchDataForUser, saveItem, deleteItem } from '../data/api.ts';

const DetailItem: React.FC<{ label: string; value: React.ReactNode }> = ({ label, value }) => (
    <div>
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <p className="text-lg text-slate-800">{value}</p>
    </div>
);

const StatusBadge: React.FC<{ status: Auditor['status'] }> = ({ status }) => (
    <span className={`px-3 py-1 text-xs font-semibold rounded-full inline-block capitalize ${status === 'active' ? 'bg-green-100 text-green-800' : 'bg-slate-100 text-slate-800'}`}>
        {status}
    </span>
);

interface AuditorsProps {
    user: User;
    navigateTo: (view: View, id?: number) => void;
    showNotification: (message: string) => void;
}

const Auditors: React.FC<AuditorsProps> = ({ user, showNotification }) => {
    const [db, setDb] = useState<AppDatabase | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [isFormModalOpen, setIsFormModalOpen] = useState(false);
    const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
    const [selectedAuditor, setSelectedAuditor] = useState<(Auditor & { assignedProjects: string, username: string }) | null>(null);
    const [modalData, setModalData] = useState<Record<string, any>>({});
    
    const loadData = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            // FIX: fetchDataForUser expects 0 arguments. The user is identified by the auth token.
            const data = await fetchDataForUser();
            setDb(data);
        } catch (err) {
            setError("Failed to load auditor data.");
            console.error(err);
        } finally {
            setLoading(false);
        }
    }, [user]);

    useEffect(() => {
        loadData();
    }, [loadData]);
    
    const handleAddNew = () => {
        setSelectedAuditor(null);
        const defaultData = { status: 'active' };
        setModalData(defaultData);
        setIsFormModalOpen(true);
    };

    const handleEdit = (auditor: Auditor & { username: string }) => {
        if (!db) return;
        const userCreds = db.users.find(u => u.name === auditor.name && u.role === 'auditor');
        const dataForModal = { ...auditor, username: userCreds?.username || '' };
        setSelectedAuditor({ ...dataForModal, assignedProjects: getAssignedProjects(auditor.name) });
        setModalData(dataForModal);
        setIsFormModalOpen(true);
    };
    
    const handleRowClick = (auditor: Auditor & { assignedProjects: string, username: string }) => {
        setSelectedAuditor(auditor);
        setIsDetailModalOpen(true);
    }
    
    const handleCloseFormModal = () => {
        setIsFormModalOpen(false);
        setSelectedAuditor(null);
        setModalData({});
    }

    const handleSave = async (data: Record<string, any>) => {
        try {
            await saveItem('auditors', data as Auditor);
            showNotification('Auditor saved successfully!');
            loadData();
        } catch (err) {
            showNotification('Error saving auditor.');
        }
    };
    
    const handleDelete = async (id: number) => {
        if (window.confirm("Are you sure you want to delete this auditor?")) {
            try {
                await deleteItem('auditors', id);
                showNotification('Auditor deleted successfully!');
                loadData();
            } catch (err) {
                showNotification('Error deleting auditor.');
            }
        }
    };

    const getAssignedProjects = (auditorName: string) => {
        return (db?.projects || []).filter(p => p.auditor === auditorName).map(p => p.name).join(', ') || 'None';
    };
    
    const augmentedAuditors = (db?.auditors || []).map(a => {
        const userCreds = db?.users.find(u => u.name === a.name && u.role === 'auditor');
        return {
            ...a,
            username: userCreds?.username || 'N/A',
            assignedProjects: getAssignedProjects(a.name)
        }
    });

    const columns: Column<typeof augmentedAuditors[0]>[] = [
        { key: 'name', header: 'Auditor Name' },
        { key: 'username', header: 'Username' },
        { key: 'specialization', header: 'Specialization' },
        { key: 'status', header: 'Status' },
        { key: 'assignedProjects', header: 'Assigned Projects' },
        { key: 'actions', header: 'Actions' },
    ];
    
    const formFields: FormField[] = [
        { name: 'name', label: 'Full Name', type: 'text', required: true },
        { name: 'username', label: 'Username', type: 'text', required: true },
        { name: 'password', label: 'Password', type: 'password', placeholder: 'Leave blank to keep unchanged' },
        { name: 'specialization', label: 'Specialization', type: 'text', placeholder: 'e.g., ISM/ISPS' },
        { name: 'status', label: 'Status', type: 'select', options: ['active', 'inactive'] },
    ];
    
    if (loading) return <div className="flex justify-center items-center h-full"><div className="spinner"></div></div>;
    if (error) return <div className="text-center p-4 text-red-600">{error}</div>;

    return (
        <>
            <GenericTable
                title="Auditors"
                collectionName="auditors"
                data={augmentedAuditors}
                columns={columns}
                onAddNew={handleAddNew}
                onRowClick={handleRowClick}
                renderRow={(auditor) => (
                    <>
                        <td className="px-6 py-4 font-medium text-slate-900">{auditor.name}</td>
                        <td className="px-6 py-4">{auditor.username}</td>
                        <td className="px-6 py-4">{auditor.specialization}</td>
                        <td className="px-6 py-4"><StatusBadge status={auditor.status} /></td>
                        <td className="px-6 py-4 text-slate-500 truncate max-w-xs">{auditor.assignedProjects}</td>
                        <td className="px-6 py-4">
                            <div className="flex gap-2">
                                <button onClick={(e) => { e.stopPropagation(); handleEdit(auditor); }} className="text-blue-600 hover:text-blue-800"><i className="fas fa-pencil-alt"></i></button>
                                <button onClick={(e) => { e.stopPropagation(); handleDelete(auditor.id); }} className="text-red-600 hover:text-red-800"><i className="fas fa-trash-alt"></i></button>
                            </div>
                        </td>
                    </>
                )}
            />
            <FormModal
                isOpen={isFormModalOpen}
                onClose={handleCloseFormModal}
                onSave={handleSave}
                fields={formFields}
                initialData={selectedAuditor}
                formData={modalData}
                onFormDataChange={setModalData}
                title={selectedAuditor ? 'Edit Auditor' : 'Add New Auditor'}
            />
            <Modal title="Auditor Details" isOpen={isDetailModalOpen} onClose={() => setIsDetailModalOpen(false)}>
                {selectedAuditor && (
                    <div className="space-y-4">
                        <DetailItem label="Full Name" value={selectedAuditor.name} />
                        <DetailItem label="Username" value={selectedAuditor.username} />
                        <DetailItem label="Specialization" value={selectedAuditor.specialization || 'N/A'} />
                        <DetailItem label="Status" value={<StatusBadge status={selectedAuditor.status} />} />
                        <DetailItem label="Assigned Projects" value={selectedAuditor.assignedProjects} />
                    </div>
                )}
            </Modal>
        </>
    );
};

export default Auditors;