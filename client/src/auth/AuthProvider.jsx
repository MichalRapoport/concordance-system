import { PublicClientApplication } from '@azure/msal-browser';
import { MsalProvider } from '@azure/msal-react';
import { msalConfig, isAuthEnabled } from './msalConfig';
import { AuthContextProvider } from './AuthContext';

const msalInstance = isAuthEnabled ? new PublicClientApplication(msalConfig) : null;

export default function AuthProvider({ children }) {
  if (!msalInstance) {
    return <AuthContextProvider>{children}</AuthContextProvider>;
  }
  return (
    <MsalProvider instance={msalInstance}>
      <AuthContextProvider>{children}</AuthContextProvider>
    </MsalProvider>
  );
}
