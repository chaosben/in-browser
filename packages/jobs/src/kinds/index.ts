import { feedKind } from './feed.js';
import type { Kind } from './kind.js';
import { weatherKind } from './weather.js';

// Every kind of job this version knows. A new kind is one module here – nothing in the frame changes (`jobs.md`).
export const KINDS: readonly Kind[] = [feedKind as Kind, weatherKind as Kind];

export const kindOf = (kind: string): Kind | undefined => KINDS.find((k) => k.kind === kind);
