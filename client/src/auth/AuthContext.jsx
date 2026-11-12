import { createContext, useCallback, useContext, useMemo } from 'react';
import { InteractionRequiredAuthError } from '@azure/msal-browser';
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

  const getToken = useCallback(async () => {
    if (!isAuthenticated) return null;
    const request = { scopes: apiScopes, account: accounts[0] };
    try {
      const result = await instance.acquireTokenSilent(request);
      return result.accessToken;
    } catch (err) {
      if (err instanceof InteractionRequiredAuthError) {
        const result = await instance.acquireTokenPopup(request);
        return result.accessToken;
      }
      return null;
    }
  }, [instance, accounts, isAuthenticated]);

  const value = useMemo(
    () => ({ getToken, isAuthenticated, instance, accounts }),
    [getToken, isAuthenticated, instance, accounts],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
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
