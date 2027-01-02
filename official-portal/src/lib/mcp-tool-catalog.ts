/**
 * NOT3METQ's initial ChatGPT/MCP capability catalogue.
 *
 * Keep this allow-list read-only by default. A tool is not exposed merely because
 * it exists here: the MCP request handler must also enforce the authenticated
 * user's grant and the exact scope listed for the capability.
 */
export type McpCapability = {
  name: string;
  title: string;
  description: string;
  requiredScopes: readonly string[];
  readOnly: true;
};

export const NOT3METQ_MCP_CAPABILITIES = [
  {
    name: 'not3metq_get_my_account',
    title: 'Get my NOT3METQ account',
    description: 'Return the authenticated member profile fields that are safe to disclose: display name, membership status, and account creation date. Never return credentials, MFA secrets, recovery codes, or internal IDs.',
    requiredScopes: ['account.profile.read'],
    readOnly: true,
  },
  {
    name: 'not3metq_list_my_connections',
    title: 'List my connected apps',
    description: 'List only the authenticated member’s connected providers, account labels, granted scopes, and connection status. Never return access tokens or refresh tokens.',
    requiredScopes: ['connections.list'],
    readOnly: true,
  },
  {
    name: 'not3metq_get_latest_release',
    title: 'Get the latest NOT3METQ release',
    description: 'Return public release metadata published by the NOT3METQ portal.',
    requiredScopes: ['portal.release.read'],
    readOnly: true,
  },
] as const satisfies readonly McpCapability[];

export type Not3metqMcpCapabilityName = typeof NOT3METQ_MCP_CAPABILITIES[number]['name'];

export function getMcpCapability(name: string): McpCapability | undefined {
  return NOT3METQ_MCP_CAPABILITIES.find((capability) => capability.name === name);
}
