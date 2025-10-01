/**
 * This directory and its files are deprecated.
 * Built-in templates are now loaded dynamically as .xlsx files from the `public/checklists/` directory.
 * See `data/api.ts` for the implementation.
 */
import type { TemplateData } from '../../types';

export const builtInTemplates: Record<string, TemplateData> = {};