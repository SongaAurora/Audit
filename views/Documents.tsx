import React, { useState, useMemo, useEffect, useCallback } from 'react';
import type { AppDatabase, UserDocument, User, View } from '../types.ts';
import Modal from '../components/Modal.tsx';
import DocumentViewer from '../components/DocumentViewer.tsx';
import { fetchDataForUser, deleteItem, uploadFileToServer, finalizeDocumentUpload } from '../data/api.ts';

interface DocumentsProps {
    user: User;
    navigateTo: (view: View, id?: number) => void;
    showNotification: (message: string) => void;
}

const formatBytes = (bytes: number, decimals = 2) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
};

type TreeNodeType = 'company' | 'ship' | 'project';
interface TreeNode {
    id: string;
    name: string;
    type: TreeNodeType;
    children?: TreeNode[];
    entityId: number | string;
}

const FolderTree: React.FC<{ treeData: TreeNode[], selectedNodeId: string, onSelectNode: (id: string) => void }> = ({ treeData, selectedNodeId, onSelectNode }) => {
    const renderNode = (node: TreeNode, level: number = 0) => {
        const isSelected = selectedNodeId === node.id;
        const iconMap = { company: 'fa-building', ship: 'fa-ship', project: 'fa-project-diagram' };
        return (
            <div key={node.id} style={{ paddingLeft: `${level * 1.5}rem` }}>
                <button
                    onClick={() => onSelectNode(node.id)}
                    className={`w-full text-left px-3 py-2 rounded-md flex items-center gap-3 text-sm ${isSelected ? 'bg-blue-100 text-blue-800 font-semibold' : 'hover:bg-slate-100'}`}
                >
                    <i className={`fas ${iconMap[node.type]} w-4 text-center text-slate-500`}></i>
                    <span className="truncate flex-1">{node.name}</span>
                </button>
                {node.children && <div className="mt-1">{node.children.map(child => renderNode(child, level + 1))}</div>}
            </div>
        );
    };

    return (
        <div className="space-y-1">
            <button onClick={() => onSelectNode('all')} className={`w-full text-left px-3 py-2 rounded-md flex items-center gap-3 text-sm ${selectedNodeId === 'all' ? 'bg-blue-100 text-blue-800 font-semibold' : 'hover:bg-slate-100'}`}>
                <i className="fas fa-folder-open w-4 text-center text-slate-500"></i>
                <span className="truncate flex-1">All Documents</span>
            </button>
            {treeData.map(node => renderNode(node))}
        </div>
    );
};

const Documents: React.FC<DocumentsProps> = ({ user, showNotification }) => {
    const [db, setDb] = useState<AppDatabase | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
    const [isViewerModalOpen, setIsViewerModalOpen] = useState(false);
    const [viewingDoc, setViewingDoc] = useState<UserDocument | null>(null);
    const [selectedNodeId, setSelectedNodeId] = useState<string>('all');
    
    const [filesToUpload, setFilesToUpload] = useState<File[]>([]);
    const [associatedProjectId, setAssociatedProjectId] = useState<string>('');
    const [isUploading, setIsUploading] = useState(false);

    const loadData = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const data = await fetchDataForUser();
            setDb(data);
        } catch (err) {
            setError("Failed to load document data.");
        } finally {
            setLoading(false);
        }
    }, [user]);

    useEffect(() => {
        loadData();
    }, [loadData]);
    
    const folderTree = useMemo((): TreeNode[] => {
        if (!db) return [];
        const { projects, ships, companies } = db;
        let tree: TreeNode[] = [];

        if (user.role === 'admin') {
            tree = companies.map(c => ({
                id: `company_${c.id}`, name: c.name, type: 'company', entityId: c.id,
                children: ships.filter(s => s.company === c.name).map(s => ({
                    id: `ship_${s.id}`, name: s.name, type: 'ship', entityId: s.id,
                    children: projects.filter(p => p.ship === s.name).map(p => ({ id: `project_${p.id}`, name: p.name, type: 'project', entityId: p.id }))
                }))
            }));
        } else if (user.role === 'company' || user.role === 'auditee') {
            const company = companies.find(c => c.name === user.company);
            if (company) tree = [{
                id: `company_${company.id}`, name: company.name, type: 'company', entityId: company.id,
                children: ships.filter(s => s.company === company.name).map(s => ({
                    id: `ship_${s.id}`, name: s.name, type: 'ship', entityId: s.id,
                    children: projects.filter(p => p.ship === s.name).map(p => ({ id: `project_${p.id}`, name: p.name, type: 'project', entityId: p.id }))
                }))
            }];
        } else if (user.role === 'auditor') {
            tree = projects.map(p => ({ id: `project_${p.id}`, name: p.name, type: 'project', entityId: p.id }));
        } else if (user.role === 'ship') {
            const ship = ships.find(s => s.name === user.name);
            if (ship) tree = [{
                id: `ship_${ship.id}`, name: ship.name, type: 'ship', entityId: ship.id,
                children: projects.filter(p => p.ship === ship.name).map(p => ({ id: `project_${p.id}`, name: p.name, type: 'project', entityId: p.id }))
            }];
        }
        return tree;
    }, [db, user]);

    const filteredDocuments = useMemo(() => {
        if (!db) return [];
        if (selectedNodeId === 'all') return db.user_documents || [];
        const [type, idStr] = selectedNodeId.split('_');
        const id = parseInt(idStr, 10);
        switch (type) {
            case 'project': return db.user_documents.filter(d => d.projectId === id);
            case 'ship':
                const ship = db.ships.find(s => s.id === id);
                if (!ship) return [];
                const shipProjects = db.projects.filter(p => p.ship === ship.name).map(p => p.id);
                return db.user_documents.filter(d => d.shipId === id || (d.projectId && shipProjects.includes(d.projectId)));
            case 'company':
                const company = db.companies.find(c => c.id === id);
                return company ? db.user_documents.filter(d => d.companyName === company.name) : [];
            default: return [];
        }
    }, [db, selectedNodeId]);

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files) setFilesToUpload(Array.from(e.target.files));
    };
    
    const handleAddNew = () => {
        const [type, idStr] = selectedNodeId.split('_');
        setAssociatedProjectId(type === 'project' ? idStr : '');
        setIsUploadModalOpen(true);
    }

    const handleUpload = async () => {
        if (filesToUpload.length === 0 || !db) return;
        setIsUploading(true);
        const projectIdNum = associatedProjectId ? parseInt(associatedProjectId, 10) : undefined;

        const uploadPromises = filesToUpload.map(async file => {
            const { storageKey } = await uploadFileToServer(file);
            const project = projectIdNum ? db.projects.find(p => p.id === projectIdNum) : null;
            let companyNameForDoc: string | undefined;
            if (user.role === 'company' || user.role === 'auditee') companyNameForDoc = user.company;
            else if (project) companyNameForDoc = project.company;
            else if (user.role === 'ship') companyNameForDoc = db.ships.find(s => s.name === user.name)?.company;

            const metadata: Partial<UserDocument> = {
                name: file.name, type: file.type, size: file.size, storageKey,
                projectId: project?.id,
                shipId: project ? db.ships.find(s => s.name === project.ship)?.id : (user.role === 'ship' ? db.ships.find(s=>s.name === user.name)?.id : undefined),
                companyName: companyNameForDoc,
            };
            await finalizeDocumentUpload(metadata);
        });

        await Promise.all(uploadPromises);
        showNotification(`${filesToUpload.length} document(s) uploaded.`);
        setIsUploading(false);
        setFilesToUpload([]);
        setAssociatedProjectId('');
        setIsUploadModalOpen(false);
        loadData();
    };

    const handleDelete = (doc: UserDocument) => {
        if (window.confirm(`Delete ${doc.name}?`)) {
            deleteItem('documents', doc.id)
                .then(() => {
                    showNotification("Document deleted.");
                    loadData();
                })
                .catch(err => showNotification(`Error deleting document: ${(err as Error).message}`));
        }
    };
    
    if (loading) return <div className="flex justify-center items-center h-full"><div className="spinner"></div></div>;
    if (error) return <div className="text-center p-4 text-red-600">{error}</div>;

    const getFileIcon = (fileName: string) => {
        const ext = fileName.split('.').pop()?.toLowerCase();
        if (['jpg', 'jpeg', 'png', 'gif'].includes(ext || '')) return 'fa-file-image';
        if (ext === 'pdf') return 'fa-file-pdf';
        return 'fa-file-alt';
    }
    
    const getSelectedFolderName = (): string => {
        if (selectedNodeId === 'all') return 'All Documents';
        const findNode = (nodes: TreeNode[], id: string): TreeNode | null => {
            for (const node of nodes) {
                if (node.id === id) return node;
                if (node.children) { const found = findNode(node.children, id); if (found) return found; }
            }
            return null;
        }
        const node = findNode(folderTree, selectedNodeId);
        return node ? node.name : 'Documents';
    }

    return (
        <div className="flex h-[calc(100vh-8rem)] gap-6">
            <div className="w-1/4 max-w-xs bg-white rounded-xl shadow-md p-4 overflow-y-auto"><h3 className="text-lg font-bold mb-4 px-2">Folders</h3><FolderTree treeData={folderTree} selectedNodeId={selectedNodeId} onSelectNode={setSelectedNodeId} /></div>
            <div className="flex-1 flex flex-col space-y-6">
                <div className="flex justify-between items-center flex-shrink-0"><h2 className="text-3xl font-bold">{getSelectedFolderName()}</h2><button onClick={handleAddNew} className="bg-blue-600 text-white font-medium px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center gap-2"><i className="fas fa-plus"></i> Upload Document</button></div>
                <div className="flex-1 bg-white rounded-xl shadow-md overflow-y-auto">
                     {filteredDocuments.length > 0 ? (<table className="w-full text-sm text-left"><thead className="text-xs uppercase bg-slate-50 sticky top-0"><tr><th className="px-6 py-3">File Name</th><th className="px-6 py-3">Uploaded By</th><th className="px-6 py-3">Date</th><th className="px-6 py-3">Size</th><th className="px-6 py-3">Actions</th></tr></thead><tbody className="bg-white">{filteredDocuments.map((doc) => (<tr key={doc.id} className="border-b hover:bg-slate-50"><td className="px-6 py-4 font-medium flex items-center gap-3"><i className={`far ${getFileIcon(doc.name)} text-lg`}></i>{doc.name}</td><td className="px-6 py-4">{doc.uploadedBy}</td><td className="px-6 py-4">{new Date(doc.timestamp).toLocaleDateString()}</td><td className="px-6 py-4">{formatBytes(doc.size)}</td><td className="px-6 py-4"><div className="flex gap-4"><button onClick={() => { setViewingDoc(doc); setIsViewerModalOpen(true); }} className="text-blue-600" title="View"><i className="fas fa-eye"></i></button><button onClick={() => handleDelete(doc)} className="text-red-600" title="Delete"><i className="fas fa-trash-alt"></i></button></div></td></tr>))}</tbody></table>) : (<div className="flex flex-col items-center justify-center h-full text-slate-500"><i className="fas fa-folder-open text-6xl text-slate-300"></i><p className="mt-4 font-semibold">This folder is empty</p><p className="text-sm">Upload a document to get started.</p></div>)}
                </div>
            </div>
            <Modal title="Upload New Document" isOpen={isUploadModalOpen} onClose={() => setIsUploadModalOpen(false)}>
                <div className="space-y-4">
                    <div><label className="block text-sm font-medium mb-1">Select File(s) or Folder</label><input type="file" multiple {...({webkitdirectory: ""} as any)} onChange={handleFileSelect} className="block w-full text-sm file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"/>{filesToUpload.length > 0 && (<ul className="mt-2 text-sm list-disc list-inside">{filesToUpload.map(f => <li key={f.name}>{f.name}</li>)}</ul>)}</div>
                    <div><label className="block text-sm font-medium mb-1">Upload to Folder</label><select value={associatedProjectId} onChange={e => setAssociatedProjectId(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"><option value="">-- General / Uncategorized --</option>{db?.projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
                    <div className="flex justify-end gap-3 pt-4"><button onClick={() => setIsUploadModalOpen(false)} className="px-4 py-2 bg-slate-200 rounded-lg hover:bg-slate-300">Cancel</button><button onClick={handleUpload} disabled={isUploading || filesToUpload.length === 0} className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-slate-400">{isUploading ? 'Uploading...' : 'Upload'}</button></div>
                </div>
            </Modal>
            <Modal title={viewingDoc?.name || 'Document Viewer'} isOpen={isViewerModalOpen} onClose={() => setIsViewerModalOpen(false)}><div className="h-[70vh]">{viewingDoc && <DocumentViewer documents={[{ path: viewingDoc.storageKey, name: viewingDoc.name }]} />}</div></Modal>
        </>
    );
};

export default Documents;