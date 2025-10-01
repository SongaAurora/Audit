import React, { useState, useEffect, useCallback } from 'react';
import type { AppDatabase, Auditee, User, View } from '../types.ts';
import { GenericTable, Column } from '../components/GenericTable.tsx';
import FormModal, { type FormField } from '../components/FormModal.tsx';
import { fetchDataForUser, saveItem, deleteItem } from '../data/api.ts';

interface AuditeesProps {
    user: User;
    navigateTo: (view: View, id?: number) => void;
    showNotification: (message: string) => void;
}

const Auditees: React.FC<AuditeesProps> = ({ user, showNotification }) => {
    const [db, setDb] = useState<AppDatabase | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingAuditee, setEditingAuditee] = useState<Auditee | null>(null);
    const [modalData, setModalData] = useState<Record<string, any>>({});
    
    const loadData = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            // FIX: fetchDataForUser expects 0 arguments. The user is identified by the auth token.
            const data = await fetchDataForUser();
            setDb(data);
        } catch (err) {
            setError("Failed to load auditee data.");
            console.error(err);
        } finally {
            setLoading(false);
        }
    }, [user]);

    useEffect(() => {
        loadData();
    }, [loadData]);

    const handleAddNew = () => {
        if (!db) return;
        setEditingAuditee(null);
        const defaultData = { company: db.companies[0]?.name || '' };
        setModalData(defaultData);
        setIsModalOpen(true);
    };

    const handleEdit = (auditee: Auditee) => {
        if (!db) return;
        const userCreds = db.users.find(u => u.name === auditee.name && u.role === 'auditee');
        const dataForModal = { ...auditee, ...(userCreds && { username: userCreds.username }) };
        setEditingAuditee(dataForModal);
        setModalData(dataForModal);
        setIsModalOpen(true);
    };
    
    const handleCloseModal = () => {
        setIsModalOpen(false);
        setEditingAuditee(null);
        setModalData({});
    }

    const handleSave = async (data: Record<string, any>) => {
        try {
            await saveItem('auditees', data as Auditee);
            showNotification('Auditee saved successfully!');
            loadData();
        } catch (err) {
            showNotification('Error saving auditee.');
        }
    };
    
    const handleDelete = async (id: number) => {
        if (window.confirm("Are you sure you want to delete this auditee?")) {
            try {
                await deleteItem('auditees', id);
                showNotification('Auditee deleted successfully!');
                loadData();
            } catch (err) {
                showNotification('Error deleting auditee.');
            }
        }
    };

    const augmentedAuditees = (db?.auditees || []).map(a => {
        const userCreds = db?.users.find(u => u.name === a.name && u.role === 'auditee');
        return {
            ...a,
            username: userCreds?.username || 'N/A',
        }
    });

    const columns: Column<(typeof augmentedAuditees)[0]>[] = [
        { key: 'name', header: 'Full Name' },
        { key: 'username', header: 'Username' },
        { key: 'company', header: 'Company' },
        { key: 'actions', header: 'Actions' },
    ];

    const formFields: FormField[] = db ? [
        { name: 'name', label: 'Full Name', type: 'text', required: true },
        { name: 'username', label: 'Username', type: 'text', required: true },
        { name: 'password', label: 'Password', type: 'password', placeholder: 'Leave blank to keep unchanged' },
        { name: 'company', label: 'Company', type: 'select', options: db.companies.map(c => c.name), required: true },
    ] : [];

    if (loading) return <div className="flex justify-center items-center h-full"><div className="spinner"></div></div>;
    if (error) return <div className="text-center p-4 text-red-600">{error}</div>;

    return (
        <>
            <GenericTable<Auditee & { username: string }>
                title="Auditees"
                collectionName="auditees"
                data={augmentedAuditees}
                columns={columns}
                onAddNew={handleAddNew}
                renderRow={(auditee) => (
                    <>
                        <td className="px-6 py-4 font-medium text-slate-900">{auditee.name}</td>
                        <td className="px-6 py-4">{auditee.username}</td>
                        <td className="px-6 py-4">{auditee.company}</td>
                        <td className="px-6 py-4">
                            <div className="flex gap-2">
                                <button onClick={(e) => { e.stopPropagation(); handleEdit(auditee); }} className="text-blue-600 hover:text-blue-800"><i className="fas fa-pencil-alt"></i></button>
                                <button onClick={(e) => { e.stopPropagation(); handleDelete(auditee.id); }} className="text-red-600 hover:text-red-800"><i className="fas fa-trash-alt"></i></button>
                            </div>
                        </td>
                    </>
                )}
            />
            <FormModal
                isOpen={isModalOpen}
                onClose={handleCloseModal}
                onSave={handleSave}
                fields={formFields}
                initialData={editingAuditee}
                formData={modalData}
                onFormDataChange={setModalData}
                title={editingAuditee ? 'Edit Auditee' : 'Add New Auditee'}
            />
        </>
    );
};

export default Auditees;