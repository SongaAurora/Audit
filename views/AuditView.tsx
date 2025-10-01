import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
// Fix: Changed 'import type' to 'import' for 'View' enum to allow its use as a value.
import { View, type ChecklistItem, type TemplateData, type Project, type Document, type SubmittedAudit, type User } from '../types.ts';
// Fix: Removed import from non-existent idb.ts module and replaced with api functions
import { getTemplateByName, getDocumentFileNames, fetchDataForUser, submitAudit, uploadFileToServer, finalizeDocumentUpload } from '../data/api.ts';
import DocumentViewer from '../components/DocumentViewer.tsx';
import ResizablePanels from '../components/ResizablePanels.tsx';
import { ImageThumbnail } from '../components/ImageThumbnail.tsx';
import ImageGalleryModal from '../components/ImageGalleryModal.tsx';

const AISuggestion: React.FC<{ itemText: string }> = ({ itemText }) => {
    const [showSuggestion, setShowSuggestion] = useState(false);
    
    const getSuggestion = () => {
        setShowSuggestion(!showSuggestion);
    };
    
    return (
        <div className="mt-4">
            <button onClick={getSuggestion} className="text-sm text-blue-600 hover:text-blue-800 font-medium flex items-center gap-2">
                 <i className="fas fa-magic"></i>
                {showSuggestion ? 'Hide Suggestion' : 'Get AI Suggestion'}
            </button>
            {showSuggestion && (
                 <div className="mt-2 p-3 bg-blue-50 border border-blue-200 text-blue-800 rounded-lg text-sm">
                    <p className="font-bold">AI Suggestion (Mock):</p>
                    <p>For "{itemText}", ensure all related documentation is cross-referenced and that recent crew training exercises covering this procedure are logged. Check for alignment with the latest circulars from the flag state.</p>
                    <p className="text-xs italic mt-2">Note: This is a sample suggestion. An active API key is required for live AI-powered recommendations.</p>
                </div>
            )}
        </div>
    );
};

interface ChecklistPanelProps {
    templateData: TemplateData | null;
    items: ChecklistItem[];
    setItems: React.Dispatch<React.SetStateAction<ChecklistItem[]>>;
    loading: boolean;
    onImageUpload: (event: React.ChangeEvent<HTMLInputElement>, itemId: number) => void;
    onRemoveImage: (itemId: number, imageIndex: number) => void;
    onViewImage: (images: { name: string; storageKey: string; type: string }[], startIndex: number) => void;
}

const ChecklistPanel: React.FC<ChecklistPanelProps> = ({ templateData, items, setItems, loading, onImageUpload, onRemoveImage, onViewImage }) => {
    const [selectedSheet, setSelectedSheet] = useState<string>('');

    useEffect(() => {
        if (templateData?.sheetNames?.[0]) {
            setSelectedSheet(templateData.sheetNames[0]);
        }
    }, [templateData]);

    const { progress, score, answeredCount, totalItems } = useMemo(() => {
        const total = items.length;
        if (total === 0) return { progress: 0, score: 0, answeredCount: 0, totalItems: 0 };

        const answered = items.filter(i => i.status !== null);
        const progress = Math.round((answered.length / total) * 100);

        const compliantCount = items.filter(i => i.status === 'Compliant').length;
        const mostlyCompliantCount = items.filter(i => i.status === 'Mostly Compliant').length;
        const naCount = items.filter(i => i.status === 'NA').length;
        
        const totalScorable = total - naCount;
        const calculatedScore = totalScorable > 0 ? Math.round(((compliantCount + (mostlyCompliantCount * 0.5)) / totalScorable) * 100) : 0;

        return { progress, score: calculatedScore, answeredCount: answered.length, totalItems: total };
    }, [items]);

    const handleSheetChange = (sheetName: string) => {
        setSelectedSheet(sheetName);
        if(templateData) {
            setItems(templateData.sheetsData[sheetName] || []);
        }
    };

    const updateItemField = (id: number, field: keyof ChecklistItem, value: any) => {
        setItems(prev => prev.map(item => item.id === id ? { ...item, [field]: value } : item));
    };
    
    if (loading) {
        return <div className="bg-white rounded-xl shadow-md h-full flex items-center justify-center"><div className="spinner"></div></div>;
    }
    
    if (!templateData || templateData.error) {
         return <div className="bg-white rounded-xl shadow-md h-full flex flex-col items-center justify-center text-red-500 p-4 text-center">
             <i className="fas fa-exclamation-triangle text-4xl mb-4"></i>
             <h3 className="font-bold text-lg">Error Loading Template</h3>
             <p className="text-sm">{templateData?.error || "Could not load the specified audit template."}</p>
         </div>;
    }

    return (
        <div className="bg-white rounded-xl shadow-md h-full flex flex-col">
            <div className="p-4 border-b flex-shrink-0">
                <h3 className="font-bold text-lg">{templateData.name}</h3>
                <select 
                    value={selectedSheet}
                    onChange={e => handleSheetChange(e.target.value)}
                    className="w-full mt-2 border border-slate-300 rounded-lg py-2 px-3 focus:ring-blue-500 focus:border-blue-500 text-sm"
                >
                     {templateData.sheetNames.map(name => <option key={name} value={name}>{name}</option>)}
                </select>

                <div className="mt-4 space-y-4">
                    <div>
                        <div className="flex justify-between items-baseline mb-1">
                            <span className="text-sm font-semibold text-slate-700">Progress</span>
                            <span className="text-xs font-medium text-slate-500">{answeredCount} of {totalItems} answered</span>
                        </div>
                        <div className="w-full bg-slate-200 rounded-full h-2.5">
                            <div 
                                className="bg-gradient-to-r from-blue-400 to-blue-600 h-2.5 rounded-full flex items-center justify-center text-white text-[10px] font-bold transition-all duration-500 ease-out" 
                                style={{ width: `${progress}%` }}
                            >
                                {progress > 15 ? `${progress}%` : ''}
                            </div>
                        </div>
                    </div>
                    <div>
                        <div className="flex justify-between items-baseline mb-1">
                            <span className="text-sm font-semibold text-slate-700">Score</span>
                            <span className="text-sm font-bold text-green-600">{score}%</span>
                        </div>
                        <div className="w-full bg-slate-200 rounded-full h-2.5">
                            <div 
                                className="bg-gradient-to-r from-green-400 to-green-600 h-2.5 rounded-full transition-all duration-500 ease-out" 
                                style={{ width: `${score}%` }}
                            ></div>
                        </div>
                    </div>
                </div>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50">
                {items.map(item => (
                    <div key={item.id} className="p-4 rounded-lg border bg-white shadow-sm space-y-3">
                        <div>
                            <p className="font-semibold">{item.serial}. {item.text}</p>
                            <p className="text-xs text-slate-500 mt-1">Refs: {item.references}</p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            {(['Compliant', 'Mostly Compliant', 'Non Compliant', 'NA'] as const).map(status => (
                                <button
                                    key={status}
                                    onClick={() => updateItemField(item.id, 'status', status)}
                                    className={`px-3 py-1 text-xs rounded-full border transition-colors ${item.status === status ? 'bg-blue-600 text-white border-blue-600 shadow-sm' : 'bg-white hover:bg-slate-100'}`}
                                >
                                    {status}
                                </button>
                            ))}
                        </div>
                         <div>
                            <label className="block text-xs font-medium text-slate-600 mb-1">Auditor Remarks</label>
                            <textarea
                                value={item.auditorRemarks || ''}
                                onChange={(e) => updateItemField(item.id, 'auditorRemarks', e.target.value)}
                                rows={2}
                                className="w-full text-sm border border-slate-300 rounded-md p-2 focus:ring-blue-500 focus:border-blue-500"
                                placeholder="Enter observations..."
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-slate-600 mb-1">Upload Evidence</label>
                            <div className="mt-1 flex items-center gap-2">
                                <input
                                    type="file"
                                    id={`image-upload-${item.id}`}
                                    className="hidden"
                                    accept="image/*"
                                    multiple
                                    onChange={(e) => onImageUpload(e, item.id)}
                                />
                                <label htmlFor={`image-upload-${item.id}`} className="cursor-pointer text-sm bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-1 rounded-md border border-slate-300">
                                    <i className="fas fa-paperclip mr-2"></i>Attach Images
                                </label>
                            </div>
                            <div className="mt-2 flex flex-wrap gap-2">
                                {item.imageData?.map((image, index) => (
                                    <div key={index} className="relative group">
                                        <ImageThumbnail image={image} onClick={() => onViewImage(item.imageData!, index)} />
                                        <button onClick={() => onRemoveImage(item.id, index)} className="absolute top-0 right-0 -mt-1 -mr-1 bg-red-500 text-white rounded-full h-5 w-5 text-xs flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">&times;</button>
                                    </div>
                                ))}
                            </div>
                        </div>
                        <AISuggestion itemText={item.text} />
                    </div>
                ))}
            </div>
        </div>
    );
};

interface AuditViewProps {
    user: User;
    projectId: number;
    navigateTo: (view: View, id?: number) => void;
    showNotification: (message: string) => void;
}

const AuditView: React.FC<AuditViewProps> = ({ user, projectId, navigateTo, showNotification }) => {
    const [project, setProject] = useState<Project | null>(null);
    const [templateData, setTemplateData] = useState<TemplateData | null>(null);
    const [generalDocuments, setGeneralDocuments] = useState<Document[]>([]);
    const [items, setItems] = useState<ChecklistItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [galleryConfig, setGalleryConfig] = useState<{ images: { name: string; storageKey: string; type: string }[], startIndex: number } | null>(null);
    
    useEffect(() => {
        const loadAuditData = async () => {
            setLoading(true);
            try {
                const db = await fetchDataForUser();
                const currentProject = db.projects.find(p => p.id === projectId);

                if (!currentProject) {
                    throw new Error("Project not found or you don't have access.");
                }
                setProject(currentProject);

                const [template, docs] = await Promise.all([
                    getTemplateByName(currentProject.template),
                    getDocumentFileNames()
                ]);

                setTemplateData(template);
                setGeneralDocuments(docs);
                if (template.sheetNames.length > 0) {
                    setItems(template.sheetsData[template.sheetNames[0]]);
                }
            } catch (error) {
                 if (error instanceof TypeError && (error as TypeError).message === 'Failed to fetch') {
                    setTemplateData({ name: "Error", sheetNames:[], sheetsData:{}, error: 'Could not connect to the backend server. Please ensure it is running.' });
                } else {
                    setTemplateData({ name: "Error", sheetNames:[], sheetsData:{}, error: (error as Error).message });
                }
                console.error("Failed to load audit data:", error);
            } finally {
                setLoading(false);
            }
        };
        loadAuditData();
    }, [user, projectId]);
    
    const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>, itemId: number) => {
        if (!e.target.files || !project) return;
        const files = Array.from(e.target.files);

        files.forEach(async (file: File) => {
            try {
                showNotification(`Uploading ${file.name}...`);
                const { storageKey } = await uploadFileToServer(file);
                await finalizeDocumentUpload({
                    name: file.name,
                    type: file.type,
                    size: file.size,
                    storageKey,
                    projectId: project.id,
                });

                const newImage = { name: file.name, type: file.type, storageKey };
                setItems(prev => prev.map(item => 
                    item.id === itemId 
                    ? { ...item, imageData: [...(item.imageData || []), newImage] } 
                    : item
                ));
                 showNotification(`${file.name} uploaded.`);
            } catch (err) {
                console.error("Failed to upload image", err);
                showNotification(`Failed to upload ${file.name}.`);
            }
        });
        e.target.value = '';
    };

    const handleRemoveImage = (itemId: number, imageIndex: number) => {
        let keyToDelete: string | null = null;
        setItems(prev => prev.map(item => {
            if (item.id === itemId) {
                keyToDelete = item.imageData?.[imageIndex]?.storageKey ?? null;
                const newImageData = item.imageData?.filter((_, idx) => idx !== imageIndex);
                return { ...item, imageData: newImageData };
            }
            return item;
        }));
        // Note: This does not delete the file from S3 to prevent accidental data loss.
        // A "soft delete" or admin-only hard delete would be needed in a production system.
        if (keyToDelete) {
             console.log(`File with key ${keyToDelete} unlinked from item. It still exists in S3.`);
        }
    };
    
    const handleViewImages = (images: { name: string; storageKey: string; type: string }[], startIndex: number) => {
        setGalleryConfig({ images, startIndex });
    };

    const displayDocuments = useMemo(() => {
        const projectDocs: Document[] = (project?.documents || []).map(doc => ({
            name: `[Project] ${doc.name}`,
            path: doc.storageKey
        }));

        // The reference docs logic is kept, but the list of files is now empty in api.ts
        const referenceDocs: Document[] = generalDocuments.map(doc => ({
            ...doc,
            name: `[Reference] ${doc.name}`
        }));

        return [...projectDocs, ...referenceDocs];
    }, [project?.documents, generalDocuments]);

    const handleSubmit = async () => {
        if (!project || !templateData || items.length === 0 || templateData.error) {
            alert("No valid checklist data to submit.");
            return;
        }

        const compliantCount = items.filter(i => i.status === 'Compliant').length;
        const mostlyCompliantCount = items.filter(i => i.status === 'Mostly Compliant').length;
        const naCount = items.filter(i => i.status === 'NA').length;
        const totalScorable = items.length - naCount;
        const score = totalScorable > 0 ? Math.round(((compliantCount + (mostlyCompliantCount * 0.5)) / totalScorable) * 100) : 0;
        
        const submission: SubmittedAudit = {
            timestamp: new Date().toISOString(),
            auditorName: project.auditor,
            templateName: project.template,
            sheetName: templateData.sheetNames[0],
            completedChecklist: items,
            findingsAtSubmission: [],
            score: score,
        };

        try {
            await submitAudit(project.id, submission);
            showNotification('Audit Submitted Successfully!');
            navigateTo(View.PROJECTS);
        } catch(err) {
            showNotification('Error submitting audit.');
        }
    };

    if (loading && !project) {
        return <div className="flex items-center justify-center h-full"><div className="spinner"></div></div>;
    }
    
    if (!project) {
        return <div className="text-center p-4 text-red-600">Project not found.</div>;
    }

    return (
        <div className="space-y-4 h-[calc(100vh-8rem)] flex flex-col">
             <div className="flex justify-between items-center flex-shrink-0">
                <h2 className="text-3xl font-bold text-slate-800">Conducting Audit: {project.name}</h2>
                <div className="flex items-center gap-2">
                     <button onClick={() => navigateTo(View.PROJECT_DETAIL, project.id)} className="bg-slate-200 text-slate-800 font-medium px-4 py-2 rounded-lg hover:bg-slate-300">
                        <i className="fas fa-arrow-left"></i> Back
                    </button>
                    <button onClick={handleSubmit} disabled={loading || !!templateData?.error} className="bg-green-600 text-white font-medium px-4 py-2 rounded-lg shadow-sm hover:bg-green-700 disabled:bg-slate-400">
                        <i className="fas fa-check-circle"></i> Submit Audit
                    </button>
                </div>
            </div>
            <div className="flex-grow min-h-0">
               <ResizablePanels
                    left={<ChecklistPanel templateData={templateData} items={items} setItems={setItems} loading={loading} onImageUpload={handleImageUpload} onRemoveImage={handleRemoveImage} onViewImage={handleViewImages} />}
                    right={<DocumentViewer documents={displayDocuments} />}
                />
            </div>
            <ImageGalleryModal
                isOpen={!!galleryConfig}
                onClose={() => setGalleryConfig(null)}
                images={galleryConfig?.images || []}
                startIndex={galleryConfig?.startIndex || 0}
            />
        </div>
    );
};

export default AuditView;