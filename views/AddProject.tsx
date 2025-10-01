import React, { useState, useEffect, useCallback, useMemo } from 'react';
// Fix: Changed 'import type' to 'import' for 'View' enum to allow its use as a value.
import { View, type AppDatabase, type Project, type ProjectDocument, type Company, type Ship, type Auditor, type TemplateData, type ChecklistItem, type User, type UserDocument } from '../types.ts';
import { getChecklistFileNames, saveCustomTemplate, parseXlsxToTemplateData, parseCsvToTemplateData, fetchDataForUser, saveItem, uploadFileToServer, finalizeDocumentUpload } from '../data/api.ts';
import FormModal, { type FormField } from '../components/FormModal.tsx';
import Modal from '../components/Modal.tsx';

const STEPS = [
  { id: 1, name: 'Project Details' },
  { id: 2, name: 'Select Template' },
  { id: 3, name: 'Upload Documents' },
  { id: 4, name: 'Review & Create' },
];

const Stepper: React.FC<{ currentStep: number }> = ({ currentStep }) => (
  <nav aria-label="Progress">
    <ol role="list" className="space-y-4 md:flex md:space-x-8 md:space-y-0">
      {STEPS.map((step) => (
        <li key={step.name} className="md:flex-1">
          {currentStep >= step.id ? (
            <div className="group flex flex-col border-l-4 border-blue-600 py-2 pl-4 md:border-l-0 md:border-t-4 md:pl-0 md:pt-4 md:pb-0">
              <span className="text-sm font-medium text-blue-600">{`Step ${step.id}`}</span>
              <span className="text-sm font-medium">{step.name}</span>
            </div>
          ) : (
            <div className="group flex flex-col border-l-4 border-slate-200 py-2 pl-4 md:border-l-0 md:border-t-4 md:pl-0 md:pt-4 md:pb-0">
              <span className="text-sm font-medium text-slate-500">{`Step ${step.id}`}</span>
              <span className="text-sm font-medium">{step.name}</span>
            </div>
          )}
        </li>
      ))}
    </ol>
  </nav>
);

const FormInput: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div>
    <label className="block text-sm font-medium text-slate-700 mb-1">{label}</label>
    {children}
  </div>
);

interface AddProjectProps {
    user: User;
    navigateTo: (view: View, id?: number) => void;
    showNotification: (message: string) => void;
}

const AddProject: React.FC<AddProjectProps> = ({ user, navigateTo, showNotification }) => {
    const [db, setDb] = useState<AppDatabase | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    
    const [currentStep, setCurrentStep] = useState(1);
    const [projectData, setProjectData] = useState<Omit<Project, 'id' | 'submittedAudits'>>({
        name: '', type: 'ISM/ISPS', company: '', ship: '', auditor: '',
        dates: new Date().toISOString().split('T')[0], status: 'active',
        template: '', layout: 'Inspection Layout', documents: [],
    });

    const [templates, setTemplates] = useState<string[]>([]);
    const [loadingTemplates, setLoadingTemplates] = useState(true);
    const [modalFor, setModalFor] = useState<null | 'company' | 'ship' | 'auditor'>(null);
    const [modalData, setModalData] = useState<Record<string, any>>({});
    const [filesToConfirm, setFilesToConfirm] = useState<File[]>([]);
    const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
    const [parsingError, setParsingError] = useState<string | null>(null);
    const [isParsing, setIsParsing] = useState(false);
    
    const loadInitialData = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const data = await fetchDataForUser();
            setDb(data);
            const firstCompany = data.companies[0]?.name || '';
            const firstShip = data.ships.filter(s => s.company === firstCompany)[0]?.name || '';
            const firstAuditor = data.auditors[0]?.name || '';
            setProjectData(prev => ({ ...prev, company: firstCompany, ship: firstShip, auditor: firstAuditor }));
        } catch (err) {
            if (err instanceof TypeError && err.message === 'Failed to fetch') {
                setError('Could not connect to the backend server. Please ensure it is running.');
            } else {
                setError(`Failed to load necessary data: ${(err as Error).message}`);
            }
            console.error(err);
        } finally {
            setLoading(false);
        }
    }, [user]);

    const refreshTemplates = useCallback(() => {
        setLoadingTemplates(true);
        getChecklistFileNames()
            .then(files => {
                setTemplates(files);
                if (files.length > 0 && !projectData.template) {
                    setProjectData(prev => ({ ...prev, template: files[0] }));
                }
            })
            .catch(err => console.error("Failed to load templates", err))
            .finally(() => setLoadingTemplates(false));
    }, [projectData.template]);

    useEffect(() => {
        loadInitialData();
        refreshTemplates();
    }, [loadInitialData, refreshTemplates]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        setProjectData(prev => ({ ...prev, [name]: value }));
    };

    const availableShips = useMemo(() => {
        if (!projectData.company || !db) return [];
        return db.ships.filter(s => s.company === projectData.company);
    }, [projectData.company, db]);

    useEffect(() => {
        const currentShipIsValid = availableShips.some(s => s.name === projectData.ship);
        if (!currentShipIsValid) {
            setProjectData(prev => ({ ...prev, ship: availableShips[0]?.name || '' }));
        }
    }, [availableShips, projectData.ship]);
    
    const handleTemplateUpload = (file: File | null) => {
        if (!file) return;
        setParsingError(null);
        setIsParsing(true);
        const reader = new FileReader();
        reader.onload = async (event) => {
            try {
                const newTemplate = file.name.toLowerCase().endsWith('.xlsx')
                    ? parseXlsxToTemplateData(event.target?.result as ArrayBuffer, file.name)
                    : parseCsvToTemplateData(event.target?.result as string, file.name);
                if (newTemplate.error) throw new Error(newTemplate.error);
                await saveCustomTemplate(newTemplate);
                refreshTemplates();
                setProjectData(p => ({...p, template: file.name}));
            } catch (err) {
                setParsingError(`Failed to parse template: ${(err as Error).message}`);
            } finally { setIsParsing(false); }
        };
        reader.onerror = () => setParsingError(`Failed to read file: ${file.name}`);
        if (file.name.toLowerCase().endsWith('.xlsx')) reader.readAsArrayBuffer(file);
        else reader.readAsText(file);
    };

    const handleFileSelection = (files: FileList | null) => {
        if (!files || files.length === 0) return;
        setFilesToConfirm(Array.from(files));
        setIsConfirmModalOpen(true);
    };

    const handleConfirmUpload = async () => {
        setIsConfirmModalOpen(false);
        const filesToUpload = [...filesToConfirm];
        setFilesToConfirm([]);

        showNotification(`Uploading ${filesToUpload.length} file(s)...`);

        const uploadPromises = filesToUpload.map(async file => {
            const { storageKey } = await uploadFileToServer(file);
            // We just store the S3 key. The backend will associate it with the project upon creation.
            const newDoc: ProjectDocument = { name: file.name, type: file.type, storageKey: storageKey };
            return newDoc;
        });
        
        const newDocs = await Promise.all(uploadPromises);
        setProjectData(prev => ({ ...prev, documents: [...prev.documents, ...newDocs] }));
        showNotification(`Finished uploading ${filesToUpload.length} file(s).`);
    };
    
    const removeDocument = (storageKey: string) => {
        // This only removes it from the list before project creation. No need to delete from S3 yet.
        setProjectData(prev => ({ ...prev, documents: prev.documents.filter(d => d.storageKey !== storageKey)}));
    };

    const handleSaveProject = async () => {
        try {
            await saveItem('projects', { ...projectData, submittedAudits: [] });
            showNotification("Project created successfully!");
            navigateTo(View.PROJECTS);
        } catch (err) {
            showNotification(`Error creating project: ${(err as Error).message}`);
        }
    };

    const openModal = (type: 'company' | 'ship' | 'auditor') => {
        setModalData(type === 'ship' ? { company: projectData.company } : {});
        setModalFor(type);
    };

    const closeModal = () => setModalFor(null);
    
    const handleSaveEntity = async (collection: 'companies' | 'ships' | 'auditors', data: any) => {
        const savedEntity = await saveItem(collection, data);
        if (collection === 'companies') setProjectData(p => ({...p, company: savedEntity.name}));
        if (collection === 'ships') setProjectData(p => ({...p, ship: savedEntity.name}));
        if (collection === 'auditors') setProjectData(p => ({...p, auditor: savedEntity.name}));
        loadInitialData();
        closeModal();
    }

    const nextStep = () => setCurrentStep(prev => Math.min(prev + 1, 4));
    const prevStep = () => setCurrentStep(prev => Math.max(prev - 1, 1));
    
    if (loading) return <div className="flex justify-center items-center h-full"><div className="spinner"></div></div>;
    if (error || !db) return <div className="text-center p-4 text-red-600 bg-red-50 rounded-lg">{error || 'Data not found.'}</div>;

    const renderStepContent = () => {
        switch (currentStep) {
            case 1:
                return (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <FormInput label="Project Name"><input type="text" name="name" value={projectData.name} onChange={handleChange} required className="w-full px-3 py-2 border border-slate-300 rounded-lg" /></FormInput>
                        <FormInput label="Project Type"><select name="type" value={projectData.type} onChange={handleChange} className="w-full px-3 py-2 border border-slate-300 rounded-lg">{['ISM/ISPS', 'VDR', 'PSC', 'SIRE'].map(o => <option key={o} value={o}>{o}</option>)}</select></FormInput>
                        <FormInput label="Company"><div className="flex gap-2"><select name="company" value={projectData.company} onChange={handleChange} className="flex-grow w-full px-3 py-2 border border-slate-300 rounded-lg">{db.companies.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}</select><button onClick={() => openModal('company')} className="px-3 py-2 bg-slate-200 rounded-lg hover:bg-slate-300 text-sm font-medium">Add New</button></div></FormInput>
                        <FormInput label="Ship"><div className="flex gap-2"><select name="ship" value={projectData.ship} onChange={handleChange} className="flex-grow w-full px-3 py-2 border border-slate-300 rounded-lg">{availableShips.map(s => <option key={s.id} value={s.name}>{s.name}</option>)}</select><button onClick={() => openModal('ship')} className="px-3 py-2 bg-slate-200 rounded-lg hover:bg-slate-300 text-sm font-medium">Add New</button></div></FormInput>
                        <FormInput label="Auditor"><div className="flex gap-2"><select name="auditor" value={projectData.auditor} onChange={handleChange} className="flex-grow w-full px-3 py-2 border border-slate-300 rounded-lg">{db.auditors.map(a => <option key={a.id} value={a.name}>{a.name}</option>)}</select><button onClick={() => openModal('auditor')} className="px-3 py-2 bg-slate-200 rounded-lg hover:bg-slate-300 text-sm font-medium">Add New</button></div></FormInput>
                        <FormInput label="Date"><input type="date" name="dates" value={projectData.dates} onChange={handleChange} className="w-full px-3 py-2 border border-slate-300 rounded-lg" /></FormInput>
                    </div>
                );
            case 2:
                return (
                    <div>
                        <h3 className="text-lg font-medium text-slate-800 mb-4">Select an Existing Checklist Template</h3>
                        {loadingTemplates ? <div className="spinner"></div> : (
                            <div className="space-y-3">
                                {templates.map(template => (
                                    <label key={template} className={`flex items-center p-4 border rounded-lg cursor-pointer ${projectData.template === template ? 'bg-blue-50 border-blue-500' : 'hover:bg-slate-50'}`}>
                                        <input type="radio" name="template" value={template} checked={projectData.template === template} onChange={handleChange} className="h-4 w-4 text-blue-600"/>
                                        <span className="ml-3 text-sm font-medium">{template}</span>
                                    </label>
                                ))}
                                {templates.length === 0 && <p className="text-slate-500 text-center p-4">No templates available. Upload one below.</p>}
                            </div>
                        )}
                        <div className="mt-8 pt-6 border-t">
                             <h4 className="text-md font-medium text-slate-800 mb-2">Or Upload a New Template</h4>
                            <p className="text-sm text-slate-500 mb-3">Upload an .xlsx or .csv file. It will be saved for future use.</p>
                            <input type="file" accept=".xlsx, .csv" onChange={e => handleTemplateUpload(e.target.files ? e.target.files[0] : null)} className="block w-full text-sm file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"/>
                            {isParsing && <p className="text-sm text-blue-600 mt-2">Parsing and saving...</p>}
                            {parsingError && <p className="text-sm text-red-600 mt-2">{parsingError}</p>}
                        </div>
                    </div>
                );
            case 3:
                 return (
                    <div>
                        <h3 className="text-lg font-medium text-slate-800 mb-4">Upload Supporting Documents</h3>
                        <div className="mt-2 flex justify-center rounded-lg border border-dashed border-slate-900/25 px-6 py-10" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); handleFileSelection(e.dataTransfer.files); }}>
                            <div className="text-center">
                                <i className="fas fa-cloud-upload-alt text-slate-300 text-4xl" aria-hidden="true"></i>
                                <div className="mt-4 flex text-sm text-slate-600"><label htmlFor="file-upload" className="relative cursor-pointer rounded-md bg-white font-semibold text-blue-600 hover:text-blue-500"><input id="file-upload" name="file-upload" type="file" className="sr-only" multiple {...({webkitdirectory: ""} as any)} onChange={e => handleFileSelection(e.target.files)} /><span>Upload files or a folder</span></label><p className="pl-1">or drag and drop</p></div>
                                <p className="text-xs text-slate-600">Any file type up to 50MB</p>
                            </div>
                        </div>
                         <div className="mt-6 space-y-2">
                            {projectData.documents.map((doc, index) => (
                                <div key={index} className="flex items-center justify-between p-2 bg-green-50 rounded-md border border-green-200">
                                     <div className="flex items-center gap-2"><i className="fas fa-check-circle text-green-500"></i><span className="text-sm truncate">{doc.name}</span></div>
                                    <button onClick={() => removeDocument(doc.storageKey)} className="text-red-500 hover:text-red-700"><i className="fas fa-times-circle"></i></button>
                                </div>
                            ))}
                        </div>
                    </div>
                );
            case 4:
                return (
                     <div>
                        <h3 className="text-lg font-medium text-slate-800 mb-4">Review Project Details</h3>
                        <div className="space-y-4 text-sm">
                            <p><strong>Name:</strong> {projectData.name || 'Not set'}</p>
                            <p><strong>Ship:</strong> {projectData.ship}</p>
                            <p><strong>Company:</strong> {projectData.company}</p>
                            <p><strong>Date:</strong> {projectData.dates}</p>
                            <p><strong>Template:</strong> {projectData.template}</p>
                            <p><strong>Documents ({projectData.documents.length}):</strong> {projectData.documents.map(d => d.name).join(', ') || 'None'}</p>
                        </div>
                    </div>
                )
        }
    };

    return (
        <>
            <div className="bg-white rounded-xl shadow-lg p-6 md:p-8">
                <Stepper currentStep={currentStep} />
                <div className="mt-8 py-6 border-t border-slate-200">{renderStepContent()}</div>
                <div className="flex justify-between items-center pt-6 border-t border-slate-200">
                    <div>{currentStep > 1 && (<button onClick={prevStep} className="bg-slate-200 font-medium px-4 py-2 rounded-lg hover:bg-slate-300">Back</button>)}</div>
                    <div className="flex gap-3">
                        <button onClick={() => navigateTo(View.PROJECTS)} className="bg-white border font-medium px-4 py-2 rounded-lg hover:bg-slate-50">Cancel</button>
                        {currentStep < 4 && (<button onClick={nextStep} className="bg-blue-600 text-white font-medium px-4 py-2 rounded-lg hover:bg-blue-700">Next</button>)}
                        {currentStep === 4 && (<button onClick={handleSaveProject} className="bg-green-600 text-white font-medium px-4 py-2 rounded-lg hover:bg-green-700">Create Project</button>)}
                    </div>
                </div>
            </div>
            
            <FormModal isOpen={modalFor === 'company'} onClose={closeModal} onSave={(data) => handleSaveEntity('companies', data as Company)} fields={[{ name: 'name', label: 'Company Name', type: 'text', required: true }, { name: 'email', label: 'Email', type: 'email', required: true }, { name: 'status', label: 'Status', type: 'select', options: ['active', 'inactive'] }]} initialData={null} formData={modalData} onFormDataChange={setModalData} title="Add New Company"/>
            <FormModal isOpen={modalFor === 'ship'} onClose={closeModal} onSave={(data) => handleSaveEntity('ships', data as Ship)} fields={[{ name: 'name', label: 'Ship Name', type: 'text', required: true }, { name: 'imo', label: 'IMO Number', type: 'text', required: true }, { name: 'company', label: 'Company', type: 'select', options: db.companies.map(c => c.name), required: true }]} initialData={null} formData={modalData} onFormDataChange={setModalData} title="Add New Ship"/>
            <FormModal isOpen={modalFor === 'auditor'} onClose={closeModal} onSave={(data) => handleSaveEntity('auditors', data as Auditor)} fields={[{ name: 'name', label: 'Full Name', type: 'text', required: true }, { name: 'username', label: 'Username', type: 'text', required: true }, { name: 'password', label: 'Password', type: 'password', required: true }, { name: 'status', label: 'Status', type: 'select', options: ['active', 'inactive'] }]} initialData={null} formData={modalData} onFormDataChange={setModalData} title="Add New Auditor"/>
            <Modal isOpen={isConfirmModalOpen} onClose={() => setIsConfirmModalOpen(false)} title="Confirm File Upload">
                <div>
                    <p className="text-sm text-slate-600 mb-4">You are about to upload the following file(s). Do you want to proceed?</p>
                    <ul className="space-y-2 max-h-60 overflow-y-auto bg-slate-50 p-3 rounded-md border">{filesToConfirm.map((file, index) => (<li key={index} className="text-sm flex items-center gap-2"><i className="far fa-file-alt"></i><span>{file.name}</span></li>))}</ul>
                    <div className="flex justify-end gap-3 pt-6">
                        <button type="button" onClick={() => setIsConfirmModalOpen(false)} className="px-4 py-2 bg-slate-200 font-medium rounded-lg hover:bg-slate-300">Cancel</button>
                        <button type="button" onClick={handleConfirmUpload} className="px-4 py-2 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700">Confirm Upload</button>
                    </div>
                </div>
            </Modal>
        </>
    );
};

export default AddProject;