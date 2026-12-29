import type { DteCommand, DteRequestContext } from "../../core/dte/types.ts";

export interface ProviderIssueResult {
  providerDocumentId: string;
  providerStatus: string;
  rawResponse?: unknown;
}

export interface DteProvider {
  readonly name: string;

  issue(
    context: DteRequestContext,
    command: DteCommand,
  ): Promise<ProviderIssueResult>;

  getStatus(providerDocumentId: string): Promise<unknown>;
}
