export type DteKind =
  | "invoice"
  | "exempt_invoice"
  | "credit_note"
  | "debit_note"
  | "dispatch_guide"
  | "receipt";

export type DteStatus =
  | "received"
  | "validating"
  | "pending_provider"
  | "accepted"
  | "rejected"
  | "processing_error"
  | "cancelled";

export interface DteRequestContext {
  companyId: string;
  issuerRut: string;
  idempotencyKey: string;
  requestedBy: string;
}

export interface DteCommand {
  kind: DteKind;
  receiverRut: string;
  currency: "CLP";
  items: DteItem[];
  reference?: DteReference;
}

export interface DteItem {
  description: string;
  quantity: number;
  unitPrice: number;
  taxExempt: boolean;
}

export interface DteReference {
  documentType: number;
  folio: number;
  date: string;
  reasonCode?: number;
  reason?: string;
}
