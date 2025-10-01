import React, { useState, useEffect } from 'react';
import { getSecureFileUrl } from '../data/api.ts';

interface DocumentViewerProps {
  documents: { path: string, name: string }[]; // path is now the S3 storageKey
  initialDocPath?: string | null;
}

const DocumentViewer: React.FC<DocumentViewerProps> = ({ documents, initialDocPath }) => {
    const [currentIndex, setCurrentIndex] = useState(-1);
    const [error, setError] = useState<string | null>(null);
    const [docUrl, setDocUrl] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);

    const selectedDoc = currentIndex > -1 ? documents[currentIndex] : null;

    useEffect(() => {
        if (initialDocPath) {
            const index = documents.findIndex(d => d.path === initialDocPath);
            setCurrentIndex(index > -1 ? index : -1);
        } else if (documents.length > 0) {
            setCurrentIndex(0);
        } else {
            setCurrentIndex(-1);
        }
    }, [initialDocPath, documents]);
    
    useEffect(() => {
        let isMounted = true;
        if (!selectedDoc) {
            setDocUrl(null);
            return;
        }
        setIsLoading(true);
        setError(null);
        setDocUrl(null); // Invalidate previous URL

        getSecureFileUrl(selectedDoc.path)
            .then(url => {
                if (isMounted) {
                    setDocUrl(url);
                }
            })
            .catch(err => {
                if (isMounted) {
                    setError('Failed to load document from storage.');
                    console.error(err);
                }
            })
            .finally(() => {
                if (isMounted) {
                    setIsLoading(false);
                }
            });
    
        return () => { isMounted = false; };
    }, [selectedDoc]);

    const handleSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const index = documents.findIndex(d => d.path === e.target.value);
        setCurrentIndex(index);
        setError(null);
    };

    const handlePrev = () => {
        setCurrentIndex(i => (i > 0 ? i - 1 : documents.length - 1));
        setError(null);
    };

    const handleNext = () => {
        setCurrentIndex(i => (i < documents.length - 1 ? i + 1 : 0));
        setError(null);
    };

    const renderContent = () => {
        if (!selectedDoc) {
            return (
                <div className="text-center text-slate-500 p-4">
                    <i className="far fa-file-pdf text-6xl text-slate-300"></i>
                    <p className="mt-2">Select a document to view</p>
                </div>
            );
        }

        if (isLoading) {
             return (
                <div className="text-center text-slate-500 p-4">
                    <div className="spinner"></div>
                    <p className="mt-2">Loading document...</p>
                </div>
            );
        }

        if (error) {
             return (
                <div className="text-center text-red-500 p-4">
                    <i className="fas fa-exclamation-triangle text-4xl mb-2"></i>
                    <p>Failed to load document.</p>
                    <p className="text-xs">{error}</p>
                </div>
            );
        }
        
        if (!docUrl) return null;

        const extension = selectedDoc.name.split('.').pop()?.toLowerCase();

        switch (extension) {
            case 'pdf':
                return <iframe src={docUrl} className="w-full h-full border-0" title={selectedDoc.name}></iframe>;
            case 'jpg':
            case 'jpeg':
            case 'png':
            case 'gif':
                return <img src={docUrl} alt={selectedDoc.name} className="max-w-full max-h-full object-contain" />;
            default:
                return (
                    <div className="text-center p-4">
                        <i className="far fa-file-alt text-6xl text-slate-300"></i>
                        <p className="mt-2 text-slate-600">Unsupported file type for preview.</p>
                        <a href={docUrl} download={selectedDoc.name} className="mt-4 inline-block bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700">
                            Download {selectedDoc.name}
                        </a>
                    </div>
                );
        }
    };


    return (
        <div className="bg-white rounded-xl shadow-md h-full flex flex-col">
            <div className="p-4 border-b flex-shrink-0">
                <select value={selectedDoc?.path || ''} onChange={handleSelect} className="w-full border border-slate-300 rounded-lg py-2 px-3 focus:ring-blue-500 focus:border-blue-500 text-sm">
                    <option value="" disabled={documents.length > 0}>-- Select a document --</option>
                    {documents.map(doc => <option key={doc.path} value={doc.path}>{doc.name}</option>)}
                </select>
                <div className="flex justify-between items-center mt-3">
                    <button onClick={handlePrev} disabled={documents.length === 0} className="px-4 py-2 text-sm font-semibold rounded-lg bg-white text-slate-700 border flex items-center gap-2 hover:bg-slate-50 disabled:opacity-50">
                        <i className="fas fa-chevron-left"></i> Previous
                    </button>
                    <button onClick={handleNext} disabled={documents.length === 0} className="px-4 py-2 text-sm font-semibold rounded-lg bg-white text-slate-700 border flex items-center gap-2 hover:bg-slate-50 disabled:opacity-50">
                        Next <i className="fas fa-chevron-right"></i>
                    </button>
                </div>
            </div>
            <div className="flex-1 bg-slate-100 rounded-b-xl flex items-center justify-center">
                {renderContent()}
            </div>
        </div>
    );
};

// Fix: Add default export for DocumentViewer component.
export default DocumentViewer;