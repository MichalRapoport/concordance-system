import { createContext, useContext } from 'react';
import { useMsal } from '@azure/msal-react';
import { apiScopes, isAuthEnabled } from './msalConfig';

const AuthContext = createContext({ getToken: async () => null, isAuthenticated: false });

export function useAuthContext() {
  return useContext(AuthContext);
}

// Inner provider — must live inside MsalProvider.
function MsalAuthContextProvider({ children }) {
  const { instance, accounts } = useMsal();
  const isAuthenticated = accounts.length > 0;

  async function getToken() {
    if (!isAuthenticated) return null;
    try {
      const result = await instance.acquireTokenSilent({
        scopes: apiScopes,
        account: accounts[0],
      });
      return result.accessToken;
    } catch {
      return null;
    }
  }

  return (
    <AuthContext.Provider value={{ getToken, isAuthenticated, instance, accounts }}>
      {children}
    </AuthContext.Provider>
  );
}

// Outer provider — safe to use whether or not auth is enabled.
export function AuthContextProvider({ children }) {
  if (!isAuthEnabled) {
    return (
      <AuthContext.Provider value={{ getToken: async () => null, isAuthenticated: false }}>
        {children}
      </AuthContext.Provider>
    );
  }
  return <MsalAuthContextProvider>{children}</MsalAuthContextProvider>;
}
