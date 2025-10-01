import React, { useState, useEffect, useCallback } from 'react';
// Fix: Changed 'import type' to 'import' for 'View' enum to allow its use as a value.
import { View, type AppDatabase, type Company, type User } from '../types.ts';
import { GenericTable, Column } from '../components/GenericTable.tsx';
import FormModal, { type FormField } from '../components/FormModal.tsx';
import { fetchDataForUser, saveItem, deleteItem } from '../data/api.ts';

const StatusBadge: React.FC<{ status: Company['status'] }> = ({ status }) => (
    <span className={`px-3 py-1 text-xs font-semibold rounded-full inline-block capitalize ${status === 'active' ? 'bg-green-100 text-green-800' : 'bg-slate-100 text-slate-800'}`}>
        {status}
    </span>
);

interface CompaniesProps {
    user: User;
    navigateTo: (view: View, id?: number) => void;
    showNotification: (message: string) => void;
}

const Companies: React.FC<CompaniesProps> = ({ user, navigateTo, showNotification }) => {
    const [db, setDb] = useState<AppDatabase | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [isFormModalOpen, setIsFormModalOpen] = useState(false);
    const [selectedCompany, setSelectedCompany] = useState<Company | null>(null);
    const [modalData, setModalData] = useState<Partial<Company>>({});

    const loadData = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            // FIX: fetchDataForUser expects 0 arguments. The user is identified by the auth token.
            const data = await fetchDataForUser();
            setDb(data);
        } catch (err) {
            setError("Failed to load company data.");
            console.error(err);
        } finally {
            setLoading(false);
        }
    }, [user]);

    useEffect(() => {
        loadData();
    }, [loadData]);

    const handleAddNew = () => {
        setSelectedCompany(null);
        const defaultData = { status: 'active' as const };
        setModalData(defaultData);
        setIsFormModalOpen(true);
    };

    const handleEdit = (company: Company & { username: string }) => {
        if (!db) return;
        const userCreds = db.users.find(u => u.name === company.name && u.role === 'company');
        const dataForModal = { ...company, username: userCreds?.username || '' };
        setSelectedCompany(dataForModal);
        setModalData(dataForModal);
        setIsFormModalOpen(true);
    };
    
    const handleCloseModal = () => {
        setIsFormModalOpen(false);
        setSelectedCompany(null);
        setModalData({});
    };
    
    const handleSave = async (data: Record<string, any>) => {
        try {
            await saveItem('companies', data as Company);
            showNotification('Company saved successfully!');
            loadData();
        } catch (err) {
            showNotification('Error saving company.');
        }
    };
    
    const handleDelete = async (id: number) => {
        if (window.confirm("Are you sure you want to delete this company?")) {
            try {
                await deleteItem('companies', id);
                showNotification('Company deleted successfully!');
                loadData();
            } catch (err) {
                showNotification('Error deleting company.');
            }
        }
    };

    const getProjectCount = (companyName: string) => {
        return (db?.projects || []).filter(p => p.company === companyName).length;
    };

    const augmentedCompanies = (db?.companies || []).map(c => {
        const userCreds = db?.users.find(u => u.name === c.name && u.role === 'company');
        return {
            ...c,
            projectCount: getProjectCount(c.name),
            username: userCreds?.username || 'N/A'
        };
    });

    const columns: Column<(typeof augmentedCompanies)[0]>[] = [
        { key: 'name', header: 'Company Name' },
        { key: 'username', header: 'Username' },
        { key: 'contact', header: 'Contact Person' },
        { key: 'email', header: 'Email' },
        { key: 'status', header: 'Status' },
        { key: 'projectCount', header: 'Projects' },
        { key: 'actions', header: 'Actions' },
    ];
    
    const formFields: FormField[] = [
        { name: 'name', label: 'Company Name', type: 'text', required: true },
        { name: 'username', label: 'Username', type: 'text', required: true },
        { name: 'password', label: 'Password', type: 'password', placeholder: 'Leave blank to keep unchanged' },
        { name: 'address', label: 'Address', type: 'text' },
        { name: 'contact', label: 'Contact Person', type: 'text' },
        { name: 'email', label: 'Email', type: 'email', required: true },
        { name: 'phone', label: 'Phone Number', type: 'text', placeholder: 'e.g., +12223334444' },
        { name: 'status', label: 'Status', type: 'select', options: ['active', 'inactive'] },
    ];

    if (loading) return <div className="flex justify-center items-center h-full"><div className="spinner"></div></div>;
    if (error) return <div className="text-center p-4 text-red-600">{error}</div>;

    return (
        <>
            <GenericTable
                title="Companies"
                collectionName="companies"
                data={augmentedCompanies}
                columns={columns}
                onAddNew={handleAddNew}
                onRowClick={(company) => navigateTo(View.COMPANY_DETAIL, company.id)}
                renderRow={(company) => (
                    <>
                        <td className="px-6 py-4 font-medium text-slate-900">{company.name}</td>
                        <td className="px-6 py-4">{company.username}</td>
                        <td className="px-6 py-4">{company.contact}</td>
                        <td className="px-6 py-4">{company.email}</td>
                        <td className="px-6 py-4"><StatusBadge status={company.status} /></td>
                        <td className="px-6 py-4 text-center">{company.projectCount}</td>
                        <td className="px-6 py-4">
                           <div className="flex gap-2">
                                <button onClick={(e) => { e.stopPropagation(); handleEdit(company); }} className="text-blue-600 hover:text-blue-800"><i className="fas fa-pencil-alt"></i></button>
                                <button onClick={(e) => { e.stopPropagation(); handleDelete(company.id); }} className="text-red-600 hover:text-red-800"><i className="fas fa-trash-alt"></i></button>
                            </div>
                        </td>
                    </>
                )}
            />
            <FormModal
                isOpen={isFormModalOpen}
                onClose={handleCloseModal}
                onSave={handleSave}
                fields={formFields}
                initialData={selectedCompany}
                formData={modalData}
                onFormDataChange={setModalData}
                title={selectedCompany ? 'Edit Company' : 'Add New Company'}
            />
        </>
    );
};

export default Companies;