import React, { useState, useEffect } from 'react';
import Modal from './Modal.tsx';

export interface FormField {
    name: string;
    label: string;
    type: 'text' | 'select' | 'date' | 'email' | 'number' | 'password';
    options?: string[];
    required?: boolean;
    placeholder?: string;
}

interface FormModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSave: (data: Record<string, any>) => void;
    fields: FormField[];
    initialData?: Record<string, any> | null;
    formData: Record<string, any>;
    onFormDataChange: (data: Record<string, any>) => void;
    title: string;
}

const FormModal: React.FC<FormModalProps> = ({ isOpen, onClose, onSave, fields, initialData, formData, onFormDataChange, title }) => {
    const [showPasswords, setShowPasswords] = useState<Record<string, boolean>>({});

    useEffect(() => {
        // Reset password visibility when the modal opens or initial data changes
        if (isOpen) {
            setShowPasswords({});
        }
    }, [isOpen, initialData]);


    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value, type } = e.target;
        // Handle number conversion for number inputs
        const finalValue = type === 'number' ? (value === '' ? '' : parseFloat(value)) : value;
        onFormDataChange({ ...formData, [name]: finalValue });
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        onSave(formData);
        onClose();
    };

    const togglePasswordVisibility = (fieldName: string) => {
        setShowPasswords(prev => ({ ...prev, [fieldName]: !prev[fieldName] }));
    };
    
    const renderField = (field: FormField) => {
        const value = formData[field.name] || '';
        
        if (field.type === 'select') {
            return (
                <select name={field.name} value={value} onChange={handleChange} required={field.required} className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-blue-500 focus:border-blue-500 text-sm">
                    {(field.options || []).length === 0 && <option value="">No options available</option>}
                    {field.options?.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                </select>
            );
        }

        if (field.type === 'password') {
            return (
                <div className="relative">
                    <input
                        type={showPasswords[field.name] ? 'text' : 'password'}
                        name={field.name}
                        value={value}
                        onChange={handleChange}
                        required={field.required}
                        placeholder={field.placeholder}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-blue-500 focus:border-blue-500 text-sm pr-10"
                        autoComplete="new-password"
                    />
                    <button
                        type="button"
                        onClick={() => togglePasswordVisibility(field.name)}
                        className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-500 hover:text-slate-700"
                        aria-label={showPasswords[field.name] ? 'Hide password' : 'Show password'}
                    >
                        <i className={`fas ${showPasswords[field.name] ? 'fa-eye-slash' : 'fa-eye'}`}></i>
                    </button>
                </div>
            );
        }
        
        return (
            <input 
                type={field.type}
                name={field.name}
                value={value}
                onChange={handleChange}
                required={field.required}
                placeholder={field.placeholder}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-blue-500 focus:border-blue-500 text-sm"
            />
        );
    }

    return (
        <Modal title={title} isOpen={isOpen} onClose={onClose}>
            <form onSubmit={handleSubmit} className="space-y-4">
                {fields.map(field => (
                    <div key={field.name}>
                        <label className="block text-sm font-medium text-slate-700 mb-1">{field.label}</label>
                        {renderField(field)}
                    </div>
                ))}
                <div className="flex justify-end gap-3 pt-4">
                    <button type="button" onClick={onClose} className="px-4 py-2 bg-slate-200 text-slate-800 rounded-lg hover:bg-slate-300 font-medium">Cancel</button>
                    <button type="submit" className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium">Save</button>
                </div>
            </form>
        </Modal>
    );
};

export default FormModal;