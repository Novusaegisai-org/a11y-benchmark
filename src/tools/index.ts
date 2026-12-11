/** Every tool the benchmark runs, by the name used in --tools, raw/<tool>/ and the table. */

import type { Tool } from '../model.ts';
import { aequiviaTool } from './aequivia.ts';
import { alfaTool } from './alfa.ts';
import { axeTool } from './axe.ts';
import { ibmTool } from './ibm.ts';
import { pa11yTool } from './pa11y.ts';

export const TOOLS: Record<string, () => Tool> = { 'axe-core': axeTool, alfa: alfaTool, 'ibm-equal-access': ibmTool, pa11y: pa11yTool, aequivia: aequiviaTool };
