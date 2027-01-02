import type { Request, Response } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { integrationConnections, users } from '../db/schema.ts';
import { authenticateDeveloperApiKey } from './developer-api-keys.ts';
import { authenticateOAuthBearer } from './oauth-server.ts';

type JsonRpcRequest = {
  jsonrpc?: unknown;
  id?: string | number | null;
  method?: unknown;
  params?: Record<string, unknown>;
};

const SERVER_INFO = {
  name: 'NOT3METQ',
  title: 'NOT3METQ Account Connector',
  version: '0.1.0',
};

const TOOLS = [
  {
    name: 'account_overview',
    title: 'My NOT3METQ account overview',
    description: 'Read the authenticated account profile and membership status belonging to the API key owner.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    requiredScope: 'not3metq.profile.read',
  },
  {
    name: 'integration_connections',
    title: 'My connected integrations',
    description: 'List provider names, account labels, granted provider scopes, and connection timestamps for the authenticated account. Never returns provider tokens.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    requiredScope: 'not3metq.integrations.read',
  },
] as const;

function parseConnectionScopes(value: string): string[] {
  try {
    const parsed: unknown = JSON.parse(value);
    if (Array.isArray(parsed)) return parsed.filter((scope): scope is string => typeof scope === 'string');
  } catch {
    // Older records may use a space-delimited scope string.
  }
  return value.split(/\s+/).filter(Boolean);
}

function sendRpc(res: Response, id: string | number | null, result: unknown, status = 200) {
  res.status(status).setHeader('Cache-Control', 'no-store');
  res.type('application/json').send({ jsonrpc: '2.0', id, result });
}

function sendRpcError(res: Response, id: string | number | null, code: number, message: string, status = 200) {
  res.status(status).setHeader('Cache-Control', 'no-store');
  res.type('application/json').send({ jsonrpc: '2.0', id, error: { code, message } });
}

export async function handleMcpRequest(req: Request, res: Response): Promise<void> {
  res.setHeader('Vary', 'Authorization');
  const authorization = req.headers.authorization ?? '';
  const match = /^Bearer ((?:ntq_live_|ntq_oauth_)[A-Za-z0-9_-]{30,})$/.exec(authorization);
  if (!match) {
    const issuer = (process.env['NOT3METQ_PUBLIC_URL'] || 'https://not3metq-official-portal.vercel.app').replace(/\/$/, '');
    res.setHeader('WWW-Authenticate', 'Bearer resource_metadata="' + issuer + '/.well-known/oauth-protected-resource/mcp"');
    res.status(401).json({ error: 'A NOT3METQ developer API key is required.' });
    return;
  }

  let identity: Awaited<ReturnType<typeof authenticateDeveloperApiKey>> | Awaited<ReturnType<typeof authenticateOAuthBearer>>;
  try {
    identity = match[1].startsWith('ntq_oauth_')
      ? await authenticateOAuthBearer(match[1])
      : await authenticateDeveloperApiKey(match[1]);
  } catch {
    res.status(503).json({ error: 'Connector authentication is temporarily unavailable.' });
    return;
  }
  if (!identity) {
    res.status(401).json({ error: 'The NOT3METQ API key is invalid or revoked.' });
    return;
  }
  if (identity.rateLimited) {
    res.status(429).json({ error: 'API key rate limit exceeded.' });
    return;
  }

  const body = req.body as JsonRpcRequest | undefined;
  const id = body && (typeof body.id === 'string' || typeof body.id === 'number' || body.id === null) ? body.id : null;
  if (!body || body.jsonrpc !== '2.0' || typeof body.method !== 'string') {
    sendRpcError(res, id, -32600, 'Invalid JSON-RPC request.', 400);
    return;
  }

  if (body.method === 'notifications/initialized') {
    res.status(202).end();
    return;
  }

  if (body.method === 'initialize') {
    sendRpc(res, id, {
      protocolVersion: '2025-03-26',
      capabilities: { tools: { listChanged: false } },
      serverInfo: SERVER_INFO,
      instructions: 'All tools are restricted to the NOT3METQ account that owns the presented API key. Only explicitly granted read scopes are available.',
    });
    return;
  }

  if (body.method === 'ping') {
    sendRpc(res, id, {});
    return;
  }

  if (body.method === 'tools/list') {
    const available = TOOLS.filter((tool) => identity!.scopes.includes(tool.requiredScope as never))
      .map(({ requiredScope: _requiredScope, ...tool }) => tool);
    sendRpc(res, id, { tools: available });
    return;
  }

  if (body.method !== 'tools/call') {
    sendRpcError(res, id, -32601, 'Method not found.');
    return;
  }

  const params = body.params ?? {};
  const toolName = params['name'];
  const args = params['arguments'];
  if (args !== undefined && (typeof args !== 'object' || args === null || Array.isArray(args) || Object.keys(args).length > 0)) {
    sendRpcError(res, id, -32602, 'This tool does not accept arguments.');
    return;
  }

  try {
    if (toolName === 'account_overview') {
      if (!identity.scopes.includes('not3metq.profile.read')) {
        sendRpcError(res, id, -32003, 'Permission not granted: not3metq.profile.read.');
        return;
      }
      const [account] = await db.select({
        displayName: users.displayName,
        email: users.email,
        membershipStatus: users.membershipStatus,
        premiumStatus: users.premiumStatus,
        createdAt: users.createdAt,
      }).from(users).where(eq(users.uid, identity.userUid)).limit(1);
      if (!account) {
        sendRpcError(res, id, -32004, 'The connected NOT3METQ account could not be found.');
        return;
      }
      sendRpc(res, id, { content: [{ type: 'text', text: JSON.stringify(account) }], structuredContent: account });
      return;
    }

    if (toolName === 'integration_connections') {
      if (!identity.scopes.includes('not3metq.integrations.read')) {
        sendRpcError(res, id, -32003, 'Permission not granted: not3metq.integrations.read.');
        return;
      }
      const connections = await db.select({
        provider: integrationConnections.provider,
        accountLabel: integrationConnections.accountLabel,
        scopes: integrationConnections.scopes,
        expiresAt: integrationConnections.expiresAt,
        updatedAt: integrationConnections.updatedAt,
      }).from(integrationConnections).where(eq(integrationConnections.userUid, identity.userUid));
      const safeConnections = connections.map((connection) => ({
        ...connection,
        scopes: parseConnectionScopes(connection.scopes),
      }));
      sendRpc(res, id, {
        content: [{ type: 'text', text: JSON.stringify(safeConnections) }],
        structuredContent: { connections: safeConnections },
      });
      return;
    }

    sendRpcError(res, id, -32602, 'Unknown tool.');
  } catch {
    sendRpcError(res, id, -32603, 'The requested account data could not be loaded.');
  }
}
