import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import type { TemplateData, ChecklistItem, Document } from '../types.ts';
import { getChecklistFileNames, getTemplateByName, getDocumentFileNames } from '../data/api.ts';
import DocumentViewer from '../components/DocumentViewer.tsx';
import ResizablePanels from '../components/ResizablePanels.tsx';


const Templates: React.FC = () => {
    const [layout, setLayout] = useState<'inspection' | 'vdr/erna'>('vdr/erna');
    const [filter, setFilter] = useState('All');
    const [templateFiles, setTemplateFiles] = useState<string[]>([]);
    const [selectedTemplateFile, setSelectedTemplateFile] = useState<string>('');
    const [selectedSheet, setSelectedSheet] = useState<string>('');
    const [templateData, setTemplateData] = useState<TemplateData | null>(null);
    const [items, setItems] = useState<ChecklistItem[]>([]);
    const [documents, setDocuments] = useState<Document[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    const filteredTemplateFiles = useMemo(() => {
        if (filter === 'All') return templateFiles;
        const normalizedFilter = filter.toLowerCase().replace('.xlsx','').replace('_','');
        return templateFiles.filter(file => file.toLowerCase().includes(normalizedFilter));
    }, [templateFiles, filter]);

    useEffect(() => {
        if (filteredTemplateFiles.length > 0 && !filteredTemplateFiles.includes(selectedTemplateFile)) {
            setSelectedTemplateFile(filteredTemplateFiles[0]);
        } else if (filteredTemplateFiles.length === 0) {
            setSelectedTemplateFile('');
            setTemplateData(null);
            setItems([]);
        }
    }, [filteredTemplateFiles, selectedTemplateFile]);

    useEffect(() => {
        const loadData = async () => {
            setIsLoading(true);
            try {
                const [files, docs] = await Promise.all([
                    getChecklistFileNames(),
                    getDocumentFileNames()
                ]);
                const sortedFiles = files.sort((a, b) => a.localeCompare(b));
                setTemplateFiles(sortedFiles);
                setDocuments(docs);
                if (sortedFiles.length > 0) {
                    setSelectedTemplateFile(sortedFiles[0]);
                } else {
                    setIsLoading(false);
                }
            } catch (error) {
                console.error("Failed to load templates or documents", error);
                setIsLoading(false);
            }
        };
        loadData();
    }, []);

    useEffect(() => {
        if (!selectedTemplateFile) return;

        const fetchTemplateData = async () => {
            setIsLoading(true);
            try {
                const data = await getTemplateByName(selectedTemplateFile);
                setTemplateData(data);
                if (data.sheetNames.length > 0) {
                    const sheet = data.sheetNames[0];
                    setSelectedSheet(sheet);
                    setItems(data.sheetsData[sheet] || []);
                } else {
                    setSelectedSheet('');
                    setItems([]);
                }
            } catch (error) {
                console.error("Failed to load template details", error);
                setTemplateData(null);
                setItems([]);
            } finally {
                setIsLoading(false);
            }
        };
        fetchTemplateData();
    }, [selectedTemplateFile]);
    
    const handleSheetChange = (sheetName: string) => {
        setSelectedSheet(sheetName);
        if (templateData) {
            setItems(templateData.sheetsData[sheetName] || []);
        }
    };

    const checklistPanel = (
        <div className="bg-white rounded-xl shadow-md h-full flex flex-col">
            <div className="p-4 border-b">
                <h3 className="font-bold text-lg">Checklist</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-2">
                    <div>
                        <label className="text-xs font-medium text-slate-500">File</label>
                        <select 
                            value={selectedTemplateFile} 
                            onChange={e => setSelectedTemplateFile(e.target.value)} 
                            className="w-full mt-1 border border-slate-300 rounded-lg py-2 px-3 focus:ring-blue-500 focus:border-blue-500 text-sm"
                            disabled={isLoading}
                        >
                            {filteredTemplateFiles.map(name => <option key={name} value={name}>{name}</option>)}
                        </select>
                    </div>
                    <div>
                        <label className="text-xs font-medium text-slate-500">Sheet</label>
                        <select 
                            value={selectedSheet} 
                            onChange={e => handleSheetChange(e.target.value)} 
                            className="w-full mt-1 border border-slate-300 rounded-lg py-2 px-3 focus:ring-blue-500 focus:border-blue-500 text-sm"
                            disabled={isLoading || !templateData?.sheetNames.length}
                        >
                            {templateData?.sheetNames.map(name => <option key={name} value={name}>{name}</option>)}
                        </select>
                    </div>
                </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50">
                {isLoading ? (
                     <div className="flex justify-center items-center h-full"><div className="spinner"></div></div>
                ) : items.map(item => (
                    <div key={item.id} className="p-4 rounded-lg border bg-white shadow-sm space-y-4 text-sm">
                        <p className="font-semibold">{item.serial}. {item.text}</p>
                        
                        <div>
                          <label className="text-xs font-medium text-slate-500">Status</label>
                          <div className="flex flex-wrap gap-2 mt-1">
                            {(['Compliant', 'Mostly Compliant', 'Non Compliant', 'NA'] as const).map(status => (
                                <button key={status} className="px-3 py-1 text-xs rounded-full border bg-white text-slate-600 cursor-not-allowed">{status}</button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <label className="text-xs font-medium text-slate-500">Classification</label>
                          <div className="flex flex-wrap gap-2 mt-1">
                            {(['In Progress', 'Submitted', 'N/A'] as const).map(cls => (
                                <button key={cls} className={`px-3 py-1 text-xs rounded-full border ${cls === 'In Progress' ? 'bg-blue-100 text-blue-800 border-blue-200' : 'bg-white text-slate-600'} cursor-not-allowed`}>{cls}</button>
                            ))}
                          </div>
                        </div>
                        
                        <div>
                            <label className="text-xs font-medium text-slate-500">Images</label>
                            <div className="mt-1 flex items-center justify-center w-full min-h-[6rem] rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 text-slate-400 cursor-not-allowed">
                                <i className="fas fa-cloud-upload-alt mr-2"></i> Click to upload images
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="text-xs font-medium text-slate-500">Vessel Remarks</label>
                                <textarea rows={2} className="w-full text-sm border border-slate-200 bg-slate-50 rounded-md p-2 mt-1 cursor-not-allowed" readOnly/>
                            </div>
                            <div>
                                <label className="text-xs font-medium text-slate-500">Auditor Remarks</label>
                                <textarea rows={2} className="w-full text-sm border border-slate-200 bg-slate-50 rounded-md p-2 mt-1 cursor-not-allowed" readOnly/>
                            </div>
                        </div>
                    </div>
                ))}
                {!isLoading && items.length === 0 && <p className="text-center text-slate-500 py-10">No checklist items in this sheet.</p>}
            </div>
            
            <div className="p-4 border-t flex-shrink-0 flex justify-between items-center bg-slate-50 rounded-b-xl">
                <div className="text-sm">Progress: 0 / {items.length}</div>
                <div className="flex items-center gap-2">
                    <div className="text-sm font-bold bg-slate-200 px-3 py-1 rounded-md">0% Score</div>
                    <button className="bg-slate-200 text-slate-700 font-medium px-3 py-1.5 rounded-lg text-sm flex items-center gap-2 hover:bg-slate-300"><i className="fas fa-file-excel"></i> Export Excel</button>
                    <button className="bg-blue-600 text-white font-medium px-3 py-1.5 rounded-lg text-sm flex items-center gap-2 hover:bg-blue-700"><i className="fas fa-file-pdf"></i> Export PDF</button>
                </div>
            </div>
        </div>
    );

    return (
        <div className="space-y-4 h-[calc(100vh-8rem)] flex flex-col">
            <div className="flex justify-between items-center flex-shrink-0">
                <h2 className="text-3xl font-bold text-slate-800">Templates</h2>
                <div className="flex items-center gap-4">
                    <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
                         {['All', 'ERNA', 'VDR', 'PSC', 'SIRE'].map(f => (
                            <button key={f} onClick={() => setFilter(f)} className={`px-3 py-1 text-sm rounded-md transition-colors ${filter === f ? 'bg-blue-600 text-white shadow-sm font-medium' : 'text-slate-600 hover:bg-white'}`}>{f}</button>
                         ))}
                    </div>
                    <div className="flex items-center gap-1 bg-slate-200 p-1 rounded-lg">
                        <button onClick={() => setLayout('inspection')} className={`px-3 py-1 text-sm rounded-md transition-colors ${layout === 'inspection' ? 'bg-white shadow-sm font-medium' : ''}`}>Inspection Layout</button>
                        <button onClick={() => setLayout('vdr/erna')} className={`px-3 py-1 text-sm rounded-md transition-colors ${layout === 'vdr/erna' ? 'bg-white shadow-sm font-medium' : ''}`}>VDR/ERNA Layout</button>
                    </div>
                </div>
            </div>

            <div className="flex-grow min-h-0">
                {layout === 'vdr/erna' ? (
                    <ResizablePanels
                        left={checklistPanel}
                        right={<DocumentViewer documents={documents} />}
                    />
                ) : (
                    checklistPanel
                )}
            </div>
        </div>
    );
};

export default Templates;