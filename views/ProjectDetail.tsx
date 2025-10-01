import React, { useState, useMemo, useEffect, useCallback } from 'react';
// Fix: Changed 'import type' to 'import' for 'View' enum to allow its use as a value.
import { View, type AppDatabase, type Project, type Finding, type SubmittedAudit, type ChecklistItem, type User } from '../types.ts';
import FormModal, { type FormField } from '../components/FormModal.tsx';
import Modal from '../components/Modal.tsx';
import { ImageThumbnail } from '../components/ImageThumbnail.tsx';
import ImageGalleryModal from '../components/ImageGalleryModal.tsx';
// Fix: Removed import from non-existent idb.ts module and replaced with api functions
import { fetchDataForUser, saveItem, getSecureFileUrl } from '../data/api.ts';

// Forward declaration for jspdf
declare const jspdf: any;

const DetailItem: React.FC<{ label: string; value: React.ReactNode }> = ({ label, value }) => (
    <div>
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{label}</p>
        <p className="text-slate-800 font-medium">{value}</p>
    </div>
);

const StatusBadge: React.FC<{ status: Project['status'] | Finding['status'] }> = ({ status }) => {
    const statusClasses: Record<string, string> = {
        active: 'bg-blue-100 text-blue-800',
        completed: 'bg-green-100 text-green-800',
        inactive: 'bg-slate-100 text-slate-800',
        open: 'bg-yellow-100 text-yellow-800',
        closed: 'bg-green-100 text-green-800',
    };
    return <span className={`px-3 py-1 text-xs font-semibold rounded-full inline-block capitalize ${statusClasses[status]}`}>{status}</span>;
}

interface ProjectDetailProps {
    user: User;
    projectId: number;
    navigateTo: (view: View, id?: number) => void;
    showNotification: (message: string) => void;
}

const LOGO_BASE64 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

// Helper to convert blob URL to base64
const toBase64 = (url: string): Promise<string> =>
    fetch(url)
    .then(response => response.blob())
    .then(blob => new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
    }));

const ProjectDetail: React.FC<ProjectDetailProps> = ({ user, projectId, navigateTo, showNotification }) => {
    const [db, setDb] = useState<AppDatabase | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [isFindingModalOpen, setIsFindingModalOpen] = useState(false);
    const [modalData, setModalData] = useState<Partial<Finding>>({});
    const [copySuccess, setCopySuccess] = useState('');
    const [viewingSubmission, setViewingSubmission] = useState<SubmittedAudit | null>(null);
    const [isPdfGenerating, setIsPdfGenerating] = useState(false);
    const [galleryConfig, setGalleryConfig] = useState<{ images: { name: string; storageKey: string; type: string }[], startIndex: number } | null>(null);

    const loadData = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            // FIX: fetchDataForUser expects 0 arguments. The user is identified by the auth token.
            const data = await fetchDataForUser();
            setDb(data);
        } catch (err) {
            setError("Failed to load project details.");
            console.error(err);
        } finally {
            setLoading(false);
        }
    }, [user]);

    useEffect(() => {
        loadData();
    }, [loadData]);
    
    const project = useMemo(() => {
        return db?.projects.find(p => p.id === projectId);
    }, [db, projectId]);

    const projectFindings = useMemo(() => {
        if (!project) return [];
        return (db?.findings || []).filter(f => f.project === project.name);
    }, [db?.findings, project]);
    
    const handleAddNewFinding = () => {
        if (!project) return;
        const defaultData = {
            project: project.name,
            status: 'open' as const,
            date: new Date().toISOString().split('T')[0],
        };
        setModalData(defaultData);
        setIsFindingModalOpen(true);
    };
    
    const handleCloseFindingModal = () => setIsFindingModalOpen(false);

    const handleSaveFinding = async (formData: Record<string, any>) => {
        try {
            await saveItem('findings', formData as Omit<Finding, 'id'>);
            showNotification("Finding saved successfully.");
            loadData();
        } catch (err) {
            showNotification("Error saving finding.");
        }
    };
    
    const handleShare = () => {
        navigator.clipboard.writeText(window.location.href).then(() => {
            setCopySuccess('Link copied!');
            setTimeout(() => setCopySuccess(''), 2000);
        }, () => setCopySuccess('Failed to copy.'));
    };
    
    const handleViewImages = (images: { name: string; storageKey: string; type: string }[], startIndex: number) => {
        setGalleryConfig({ images, startIndex });
    };

    const handleDownloadPdf = async (submission: SubmittedAudit) => {
        if (!project) return;
        setIsPdfGenerating(true);
        try {
            const { jsPDF } = (window as any).jspdf;
            const doc = new jsPDF();

            const imagePromises = submission.completedChecklist.flatMap(item => item.imageData || []).map(async image => {
                try {
                    const url = await getSecureFileUrl(image.storageKey);
                    const dataUrl = await toBase64(url); // Convert blob URL to base64
                    return { storageKey: image.storageKey, dataUrl: dataUrl };
                } catch (error) {
                    console.error(`Error processing image ${image.storageKey} for PDF:`, error);
                    return { storageKey: image.storageKey, dataUrl: null };
                }
            });
            const imageDataResults = await Promise.all(imagePromises);
            const imageDataMap = new Map(imageDataResults.map(i => [i.storageKey, i.dataUrl]));

            const pageHeight = doc.internal.pageSize.getHeight();
            const pageWidth = doc.internal.pageSize.getWidth();
            const margin = 14;

            const addHeader = () => { doc.addImage(LOGO_BASE64, 'PNG', margin, 10, 25, 12); doc.setFontSize(18).setFont('helvetica', 'bold').setTextColor('#1e293b').text('Audit Report', margin + 30, 18); doc.setDrawColor('#e2e8f0').line(margin, 25, pageWidth - margin, 25); };
            const addFooter = (pageNumber: number) => { doc.setFontSize(8).setTextColor('#64748b').text(`Page ${pageNumber}`, pageWidth / 2, pageHeight - 10, { align: 'center' }).text(`Generated: ${new Date().toLocaleDateString()}`, margin, pageHeight - 10); };
            
            let pageCount = 1;
            addHeader();
            addFooter(pageCount);

            doc.setFontSize(14).setFont('helvetica', 'bold').text('Audit Summary', margin, 38);
            (doc as any).autoTable({ startY: 42, body: [['Project:', project.name], ['Ship:', project.ship], ['Auditor:', submission.auditorName], ['Date:', new Date(submission.timestamp).toLocaleDateString()], ['Score:', `${submission.score}%`]], theme: 'plain' });
            const finalY = (doc as any).lastAutoTable.finalY || 60;

            doc.setFontSize(14).setFont('helvetica', 'bold').text('Checklist Details', margin, finalY + 10);
            (doc as any).autoTable({ startY: finalY + 15, head: [["#", "Item", "Status", "Remarks & Evidence"]], body: submission.completedChecklist.map(item => [item.serial, item.text, item.status || 'N/A', item.auditorRemarks || '', { _imageData: item.imageData?.map(img => ({ ...img, data: imageDataMap.get(img.storageKey) })) }]), theme: 'striped', headStyles: { fillColor: [59, 130, 246] }, didDrawPage: (data: any) => { if (data.pageNumber > 1) { pageCount++; addHeader(); addFooter(pageCount); } }, didDrawCell: (data: any) => {
                if (data.column.dataKey === 3) {
                    const images = data.row.raw[4]._imageData;
                    if (images) {
                        let imageY = data.cell.y + 2;
                        images.forEach((img: any) => { if (img.data) { try { doc.addImage(img.data, img.type.split('/')[1].toUpperCase(), data.cell.x + 2, imageY, 20, 20); imageY += 22; } catch(e){ console.error(e); } } });
                    }
                }
            }});

            doc.save(`Audit-Report-${project.name.replace(/\s/g, '_')}.pdf`);
        } catch (error) {
            console.error("Failed to generate PDF:", error);
            alert("An error occurred during PDF generation.");
        } finally {
            setIsPdfGenerating(false);
        }
    };
    
    if (loading) return <div className="flex justify-center items-center h-full"><div className="spinner"></div></div>;
    if (error || !project) return <div className="text-center p-4 text-red-600">{error || 'Project not found.'}</div>;

    const formFields: FormField[] = [
        { name: 'description', label: 'Description', type: 'text', required: true },
        { name: 'status', label: 'Status', type: 'select', options: ['open', 'closed'], required: true },
        { name: 'date', label: 'Date Opened', type: 'date', required: true },
        { name: 'dueDate', label: 'Due Date', type: 'date' },
    ];

    return (
        <div className="space-y-6">
             <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <button onClick={() => navigateTo(View.PROJECTS)} className="bg-white border h-10 w-10 rounded-lg hover:bg-slate-100 flex items-center justify-center"><i className="fas fa-arrow-left"></i></button>
                    <h2 className="text-3xl font-bold text-slate-800">{project.name}</h2>
                </div>
                <div className="relative"><button onClick={handleShare} className="bg-white border font-medium px-4 py-2 rounded-lg hover:bg-slate-100 flex items-center gap-2"><i className="fas fa-share-alt"></i> Share</button>{copySuccess && <div className="absolute -top-10 right-0 bg-slate-800 text-white text-xs rounded-md px-2 py-1">{copySuccess}</div>}</div>
            </div>

            <div className="bg-white p-6 rounded-xl shadow-md border"><div className="grid grid-cols-2 md:grid-cols-5 gap-6"><DetailItem label="Audit Type" value={project.type} /><DetailItem label="Template" value={project.template} /><DetailItem label="Ship" value={project.ship} /><DetailItem label="Auditor" value={project.auditor} /><DetailItem label="Status" value={<StatusBadge status={project.status} />} /></div></div>

            <div className="bg-white p-6 rounded-xl shadow-md border">
                <div className="flex justify-between items-center mb-4"><h3 className="text-xl font-bold">Findings ({projectFindings.length})</h3><button onClick={handleAddNewFinding} className="bg-blue-600 text-white font-medium px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center gap-2"><i className="fas fa-plus"></i> Add Finding</button></div>
                {projectFindings.length > 0 ? (<div className="overflow-x-auto"><table className="w-full text-sm text-left"><thead className="text-xs uppercase bg-slate-50"><tr><th className="px-4 py-3">Description</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Due Date</th></tr></thead><tbody>{projectFindings.map(f => (<tr key={f.id} className="border-b"><td className="px-4 py-3">{f.description}</td><td className="px-4 py-3"><StatusBadge status={f.status} /></td><td className="px-4 py-3">{f.dueDate}</td></tr>))}</tbody></table></div>) : (<p className="text-center text-slate-500 py-8">No findings recorded.</p>)}
            </div>

            <div className="bg-white p-6 rounded-xl shadow-md border">
                 <h3 className="text-xl font-bold mb-4">Submitted Audit Reports ({project.submittedAudits.length})</h3>
                 {project.submittedAudits.length > 0 ? (<div className="overflow-x-auto"><table className="w-full text-sm text-left"><thead className="text-xs uppercase bg-slate-50"><tr><th className="px-4 py-3">Date</th><th className="px-4 py-3">Auditor</th><th className="px-4 py-3">Score</th><th className="px-4 py-3">Actions</th></tr></thead><tbody>{project.submittedAudits.map((s, i) => (<tr key={i} className="border-b"><td className="px-4 py-3">{new Date(s.timestamp).toLocaleString()}</td><td className="px-4 py-3">{s.auditorName}</td><td className="px-4 py-3 font-bold">{s.score}%</td><td className="px-4 py-3"><button onClick={() => setViewingSubmission(s)} className="text-blue-600 hover:underline text-xs font-semibold">View Details</button></td></tr>))}</tbody></table></div>) : (<p className="text-center text-slate-500 py-8">No audit reports submitted yet.</p>)}
            </div>
            
             <div className="flex justify-end"><button onClick={() => navigateTo(View.AUDIT_VIEW, project.id)} className="bg-green-600 text-white font-bold text-lg px-8 py-3 rounded-lg shadow-lg hover:bg-green-700">Conduct Audit</button></div>
            
            <FormModal isOpen={isFindingModalOpen} onClose={handleCloseFindingModal} onSave={handleSaveFinding} fields={formFields} initialData={null} formData={modalData} onFormDataChange={setModalData} title="Add New Finding"/>

            <Modal title={`Audit Report - ${viewingSubmission ? new Date(viewingSubmission.timestamp).toLocaleDateString() : ''}`} isOpen={!!viewingSubmission} onClose={() => setViewingSubmission(null)}>
                {viewingSubmission && (<>
                    <div className="space-y-4 max-h-[60vh] overflow-y-auto p-1">
                        <div className="flex justify-between items-baseline"><h4 className="font-bold">Score: {viewingSubmission.score}%</h4><p className="text-sm">Auditor: {viewingSubmission.auditorName}</p></div>
                        <div className="space-y-3">{viewingSubmission.completedChecklist.map(item => (<div key={item.id} className="p-3 bg-slate-50 rounded-md border text-sm"><p className="font-semibold">{item.serial}. {item.text}</p><p><strong>Status:</strong> <span className={`font-medium ${item.status === 'Compliant' ? 'text-green-600' : item.status === 'Non Compliant' ? 'text-red-600' : ''}`}>{item.status || 'N/A'}</span></p>{item.auditorRemarks && <p className="mt-1 bg-white p-2 rounded border italic"><strong>Remarks:</strong> {item.auditorRemarks}</p>}{item.imageData && item.imageData.length > 0 && (<div className="mt-2"><p className="text-xs font-semibold">Evidence:</p><div className="flex flex-wrap gap-2 mt-1">{item.imageData.map((image, index) => (<ImageThumbnail key={index} image={image} onClick={() => handleViewImages(item.imageData!, index)} />))}</div></div>)}</div>))}</div>
                    </div>
                    <div className="mt-4 pt-4 border-t flex justify-end"><button onClick={() => handleDownloadPdf(viewingSubmission)} disabled={isPdfGenerating} className="bg-blue-600 text-white font-medium px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center gap-2 disabled:bg-blue-400"><i className="fas fa-file-pdf"></i>{isPdfGenerating ? 'Generating...' : 'Download PDF'}</button></div>
                </>)}
            </Modal>
             <ImageGalleryModal isOpen={!!galleryConfig} onClose={() => setGalleryConfig(null)} images={galleryConfig?.images || []} startIndex={galleryConfig?.startIndex || 0}/>
        </div>
    );
};

export default ProjectDetail;