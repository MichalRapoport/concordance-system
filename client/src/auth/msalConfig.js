const tenantId = import.meta.env.VITE_AZURE_TENANT_ID;
const clientId = import.meta.env.VITE_AZURE_CLIENT_ID;

export const msalConfig = {
  auth: {
    clientId: clientId ?? '',
    authority: `https://login.microsoftonline.com/${tenantId ?? 'common'}`,
    redirectUri: window.location.origin,
  },
  cache: {
    cacheLocation: 'sessionStorage',
    storeAuthStateInCookie: false,
  },
};

// Scopes for the backend API — must match the scope exposed in Azure Portal.
export const apiScopes = [`api://${clientId}/access_as_user`];

export const isAuthEnabled = Boolean(tenantId && clientId);
