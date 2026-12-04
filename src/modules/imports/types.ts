import type { EntityType } from './contract';

export type Row = Record<string, unknown> & {
  id: string;
  organizationId: string;
};
export type ImportIssue = { code: string; message: string; record?: string };
export type FieldChange = {
  before: unknown;
  after: unknown;
  intent: 'set' | 'unknown' | 'clear';
};
export type RecordChange = {
  type: EntityType;
  externalId: string | null;
  id: string;
  action: 'create' | 'update' | 'unchanged';
  fields: Record<string, FieldChange>;
  locator: string;
};
export type ImportReport = {
  version: 1;
  status: 'preview' | 'applied' | 'unchanged' | 'blocked' | 'failed';
  inputHash: string;
  organization: string;
  source: string;
  runId: string | null;
  created: number;
  updated: number;
  unchanged: number;
  identityBindings: number;
  aliasesCreated: number;
  metadataChanges: string[];
  metadataDetails: Record<string, { before: unknown; after: unknown }>;
  changes: RecordChange[];
  warnings: ImportIssue[];
  errors: ImportIssue[];
  discrepancies: {
    snapshotId: string;
    sameCutoff: boolean;
    conclusive: boolean;
    differences: unknown[];
    provisionalReasons: string[];
    unknownFields: { participantId: string; field: string }[];
  }[];
};
