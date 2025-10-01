import type { AppDatabase, TemplateData, Document, User, UserDocument, SubmittedAudit, UserCredentials, Finding } from '../types.ts';

declare const XLSX: any;

const API_BASE_URL = '/api';

// --- Helper Functions ---

const getAuthHeaders = () => {
    const token = localStorage.getItem('seawise_token');
    return {
        'Content-Type': 'application/json',
        ...(token && { 'Authorization': `Bearer ${token}` }),
    };
};

const handleResponse = async (response: Response) => {
    if (!response.ok) {
        const error = await response.json().catch(() => ({ message: response.statusText }));
        throw new Error(error.message || `HTTP error! status: ${response.status}`);
    }
    return response.json();
};

// --- User & Session ---

export const loginUser = async (username: string, password?: string): Promise<{ user: User, token: string } | null> => {
    const response = await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
    });
    if (!response.ok) return null;
    return response.json();
};

export const fetchDataForUser = (): Promise<AppDatabase> => {
    return fetch(`${API_BASE_URL}/bootstrap`, { headers: getAuthHeaders() }).then(handleResponse);
}

// --- Generic Save/Delete ---

export const saveItem = async <T extends { id?: number }>(collection: string, item: Omit<T, 'id'> | T): Promise<T> => {
    const isNew = !('id' in item) || !item.id;
    const url = isNew ? `${API_BASE_URL}/${collection}` : `${API_BASE_URL}/${collection}/${(item as T).id}`;
    const method = isNew ? 'POST' : 'PUT';

    return fetch(url, {
        method: method,
        headers: getAuthHeaders(),
        body: JSON.stringify(item),
    }).then(handleResponse);
}

export const deleteItem = (collection: string, id: number): Promise<void> => {
    return fetch(`${API_BASE_URL}/${collection}/${id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
    }).then(response => {
        if (!response.ok) throw new Error('Failed to delete item.');
    });
}

// --- Specific Actions ---
export const submitAudit = (projectId: number, submission: SubmittedAudit): Promise<void> => {
    return fetch(`${API_BASE_URL}/projects/${projectId}/submit`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(submission),
    }).then(handleResponse);
}

// --- File Upload & View (Now connects to backend) ---

export const uploadFileToServer = async (file: File): Promise<{ storageKey: string }> => {
    const formData = new FormData();
    formData.append('document', file);
    
    // Remove Content-Type header so browser can set it with boundary
    const headers = getAuthHeaders();
    // @ts-ignore
    delete headers['Content-Type'];

    const response = await fetch(`${API_BASE_URL}/documents/upload`, {
        method: 'POST',
        headers: headers,
        body: formData,
    });

    if (!response.ok) {
        throw new Error('File upload failed');
    }
    const result = await response.json();
    return { storageKey: result.filename }; // The backend now returns the filename as the key
};

export const finalizeDocumentUpload = (metadata: Partial<UserDocument>): Promise<UserDocument> => {
    return fetch(`${API_BASE_URL}/documents/finalize`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(metadata),
    }).then(handleResponse);
};

export const getSecureFileUrl = (storageKey: string): Promise<string> => {
    // The storage key is the filename. We construct a direct URL to the backend's serving endpoint.
    const token = localStorage.getItem('seawise_token');
    // While the endpoint is static, adding a token query param can be a simple way to pass auth
    // if the static serving middleware is ever replaced with a protected route. For now, it's illustrative.
    return Promise.resolve(`${API_BASE_URL}/documents/view/${storageKey}?token=${token}`);
};


// --- Template & Document Parsing (Client-Side - Unchanged) ---

const CUSTOM_TEMPLATES_KEY = 'seawise_custom_templates';
const BUILT_IN_TEMPLATE_FILES = [
    'erna.xlsx', 'vdr_analysis.xlsx', 'psc_checklist.xlsx', 'sire_viq7.xlsx',
];
const MOCK_DOCUMENT_FILES: string[] = [];

const parseWorkbookToTemplateData = (workbook: any, fileName: string): TemplateData => {
    try {
        const sheetsData: { [key: string]: any[] } = {};
        workbook.SheetNames.forEach((sheetName: string) => {
            const worksheet = workbook.Sheets[sheetName];
            const json: any[] = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });
             if (json.length < 1) { sheetsData[sheetName] = []; return; }
            const header: string[] = json[0].map((h:any) => String(h || '').toLowerCase().trim());
            const findKeyIndex = (possibleNames: string[]) => header.findIndex((h:string) => possibleNames.some(pn => h.includes(pn)));
            const serialIndex = findKeyIndex(['s.no', 'serial', 'sr no', '#', 'no.']);
            let textIndex = findKeyIndex(['text', 'question', 'item', 'description', 'procedure', 'guidance']);
            const referencesIndex = findKeyIndex(['ref', 'reference']);
            if (textIndex === -1) textIndex = serialIndex === 0 ? 1 : 0;
            const dataRows = json.slice(1);
            sheetsData[sheetName] = dataRows.map((row: any[], index) => ({
                id: index + 1,
                serial: serialIndex > -1 ? String(row[serialIndex] || '') : String(index + 1),
                text: textIndex > -1 ? String(row[textIndex] || '') : '',
                references: referencesIndex > -1 ? String(row[referencesIndex] || '') : '',
                status: null, findingType: null, auditorRemarks: '', referenceLink: '',
            })).filter(item => {
                const textValue = item.text.trim();
                if (!textValue) return false;
                const isLikelyHeader = /^(SET|SECTION|CHAPTER|PART)\s*\d*[:.\s]*-*\s*[\w\s]+$/i.test(textValue) || (textValue === textValue.toUpperCase() && !/[a-z]/.test(textValue) && textValue.length < 50);
                return !isLikelyHeader;
            });
        });
        return { name: fileName, sheetNames: workbook.SheetNames, sheetsData };
    } catch (error) {
        console.error(`Error parsing ${fileName}:`, error);
        return { name: fileName, sheetNames: [], sheetsData: {}, error: `Failed to parse file.` };
    }
};
export const parseXlsxToTemplateData = (fileData: ArrayBuffer, fileName: string): TemplateData => parseWorkbookToTemplateData(XLSX.read(fileData, { type: 'array' }), fileName);
export const parseCsvToTemplateData = (fileData: string, fileName: string): TemplateData => parseWorkbookToTemplateData(XLSX.read(fileData, { type: 'string' }), fileName);
const getCustomTemplates = (): Record<string, TemplateData> => JSON.parse(localStorage.getItem(CUSTOM_TEMPLATES_KEY) || '{}');
export const saveCustomTemplate = (templateData: TemplateData): Promise<void> => {
    const templates = getCustomTemplates();
    templates[templateData.name] = templateData;
    localStorage.setItem(CUSTOM_TEMPLATES_KEY, JSON.stringify(templates));
    return Promise.resolve();
};
export const getChecklistFileNames = async (): Promise<string[]> => Promise.resolve([...new Set([...BUILT_IN_TEMPLATE_FILES, ...Object.keys(getCustomTemplates())])].sort());
export const getDocumentFileNames = async (): Promise<Document[]> => Promise.resolve(MOCK_DOCUMENT_FILES.map(file => ({ path: file, name: file.split('/').pop()?.replace(/_/g, ' ').replace(/\.(pdf|xlsx|csv)$/, '') || file })));

export const getTemplateByName = async (fileName: string): Promise<TemplateData> => {
    const custom = getCustomTemplates()[fileName];
    if (custom) return Promise.resolve(custom);
    try {
        const response = await fetch(`checklists/${fileName}`);
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        if (fileName.toLowerCase().endsWith('.xlsx')) return parseXlsxToTemplateData(await response.arrayBuffer(), fileName);
        if (fileName.toLowerCase().endsWith('.csv')) return parseCsvToTemplateData(await response.text(), fileName);
        throw new Error(`Unsupported file type: ${fileName}`);
    } catch (error) {
        return { name: fileName, sheetNames: [], sheetsData: {}, error: `Template "${fileName}" could not be loaded.` };
    }
};

// Renamed for clarity, as it's now a server upload
export const uploadFileToS3 = uploadFileToServer;