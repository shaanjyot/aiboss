import type { McpConnectorConfig } from "@aiboss/shared";

export type McpOperation = "read" | "write" | "sync" | "search" | "webhook";

export interface McpConnector {
  type: string;
  name: string;
  read(resource: string, params?: Record<string, unknown>): Promise<unknown>;
  write(resource: string, data: Record<string, unknown>): Promise<unknown>;
  sync(options?: Record<string, unknown>): Promise<{ synced: number; errors: string[] }>;
  search(query: string, filters?: Record<string, unknown>): Promise<unknown[]>;
  webhook?(payload: Record<string, unknown>): Promise<void>;
}

export const SUPPORTED_CONNECTORS = [
  "tally",
  "erpnext",
  "zoho-books",
  "shopify",
  "woocommerce",
  "amazon",
  "flipkart",
  "indiamart",
  "razorpay",
  "phonepe",
  "gst-portal",
  "banking",
] as const;

export type ConnectorType = (typeof SUPPORTED_CONNECTORS)[number];

export class McpGateway {
  private connectors = new Map<string, McpConnector>();

  register(id: string, connector: McpConnector): void {
    this.connectors.set(id, connector);
  }

  async execute(
    connectorId: string,
    operation: McpOperation,
    params: {
      resource?: string;
      data?: Record<string, unknown>;
      query?: string;
      filters?: Record<string, unknown>;
      payload?: Record<string, unknown>;
    },
  ): Promise<unknown> {
    const connector = this.connectors.get(connectorId);
    if (!connector) {
      throw new Error(`MCP connector not found: ${connectorId}`);
    }

    switch (operation) {
      case "read":
        return connector.read(params.resource ?? "", params.filters);
      case "write":
        return connector.write(params.resource ?? "", params.data ?? {});
      case "sync":
        return connector.sync(params.filters);
      case "search":
        return connector.search(params.query ?? "", params.filters);
      case "webhook":
        if (!connector.webhook) {
          throw new Error(`Connector ${connectorId} does not support webhooks`);
        }
        await connector.webhook(params.payload ?? {});
        return { ok: true };
      default: {
        const _exhaustive: never = operation;
        throw new Error(`Unknown operation: ${_exhaustive}`);
      }
    }
  }
}

export function createConnectorStub(
  type: ConnectorType,
  config: McpConnectorConfig,
): McpConnector {
  return {
    type,
    name: type,
    async read() {
      return { stub: true, type, message: "Connector not yet implemented" };
    },
    async write() {
      return { stub: true, type, message: "Connector not yet implemented" };
    },
    async sync() {
      return { synced: 0, errors: [`${type} sync not yet implemented`] };
    },
    async search() {
      return [];
    },
  };
}
