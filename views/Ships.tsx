import React, { useState, useEffect, useCallback } from 'react';
// Fix: Changed 'import type' to 'import' for 'View' enum to allow its use as a value.
import { View, type AppDatabase, type Ship, type User } from '../types.ts';
import { GenericTable, Column } from '../components/GenericTable.tsx';
import FormModal, { type FormField } from '../components/FormModal.tsx';
import { fetchDataForUser, saveItem, deleteItem } from '../data/api.ts';

interface ShipsProps {
    user: User;
    navigateTo: (view: View, id?: number) => void;
    showNotification: (message: string) => void;
}

const Ships: React.FC<ShipsProps> = ({ user, navigateTo, showNotification }) => {
    const [db, setDb] = useState<AppDatabase | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [isFormModalOpen, setIsFormModalOpen] = useState(false);
    const [selectedShip, setSelectedShip] = useState<Ship | null>(null);
    const [modalData, setModalData] = useState<Partial<Ship>>({});

    const loadData = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            // FIX: fetchDataForUser expects 0 arguments. The user is identified by the auth token.
            const data = await fetchDataForUser();
            setDb(data);
        } catch (err) {
            setError("Failed to load ship data.");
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
        setSelectedShip(null);
        const defaultData = { company: db.companies[0]?.name || '' };
        setModalData(defaultData);
        setIsFormModalOpen(true);
    };

    const handleEdit = (ship: Ship) => {
        setSelectedShip(ship);
        setModalData(ship);
        setIsFormModalOpen(true);
    };
    
    const handleCloseModal = () => {
        setIsFormModalOpen(false);
        setSelectedShip(null);
        setModalData({});
    }

    const handleSave = async (data: Record<string, any>) => {
        try {
            await saveItem('ships', data as Ship);
            showNotification('Ship saved successfully!');
            loadData();
        } catch (err) {
            showNotification('Error saving ship.');
        }
    };
    
    const handleDelete = async (id: number) => {
        if (window.confirm("Are you sure you want to delete this ship?")) {
            try {
                await deleteItem('ships', id);
                showNotification('Ship deleted successfully!');
                loadData();
            } catch (err) {
                showNotification('Error deleting ship.');
            }
        }
    };

    const columns: Column<Ship>[] = [
        { key: 'name', header: 'Ship Name' },
        { key: 'imo', header: 'IMO' },
        { key: 'type', header: 'Type' },
        { key: 'company', header: 'Company' },
        { key: 'actions', header: 'Actions' },
    ];
    
    const formFields: FormField[] = db ? [
        { name: 'name', label: 'Ship Name', type: 'text', required: true },
        { name: 'imo', label: 'IMO Number', type: 'text', required: true },
        { name: 'type', label: 'Ship Type', type: 'text', placeholder: 'e.g., Container Ship' },
        { name: 'company', label: 'Company', type: 'select', options: db.companies.map(c => c.name), required: true },
        { name: 'loa', label: 'Length Overall (m)', type: 'number', placeholder: 'e.g., 185.5' },
        { name: 'beam', label: 'Beam (m)', type: 'number', placeholder: 'e.g., 32.2' },
        { name: 'draft', label: 'Draft (m)', type: 'number', placeholder: 'e.g., 12.5' },
    ] : [];

    if (loading) return <div className="flex justify-center items-center h-full"><div className="spinner"></div></div>;
    if (error) return <div className="text-center p-4 text-red-600">{error}</div>;

    return (
        <>
            <GenericTable<Ship>
                title="Ships"
                collectionName="ships"
                data={db?.ships || []}
                columns={columns}
                onAddNew={user.role === 'admin' ? handleAddNew : undefined}
                onRowClick={(ship) => navigateTo(View.SHIP_DETAIL, ship.id)}
                renderRow={(ship) => (
                    <>
                        <td className="px-6 py-4">{ship.name}</td>
                        <td className="px-6 py-4">{ship.imo}</td>
                        <td className="px-6 py-4">{ship.type}</td>
                        <td className="px-6 py-4">{ship.company}</td>
                        <td className="px-6 py-4">
                             <div className="flex gap-2">
                                <button onClick={(e) => { e.stopPropagation(); handleEdit(ship); }} className="text-blue-600 hover:text-blue-800"><i className="fas fa-pencil-alt"></i></button>
                                <button onClick={(e) => { e.stopPropagation(); handleDelete(ship.id); }} className="text-red-600 hover:text-red-800"><i className="fas fa-trash-alt"></i></button>
                            </div>
                        </td>
                    </>
                )}
            />
            {db && (
                <FormModal
                    isOpen={isFormModalOpen}
                    onClose={handleCloseModal}
                    onSave={handleSave}
                    fields={formFields}
                    initialData={selectedShip}
                    formData={modalData}
                    onFormDataChange={setModalData}
                    title={selectedShip ? 'Edit Ship' : 'Add New Ship'}
                />
            )}
        </>
    );
};

export default Ships;