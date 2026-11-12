import React from 'react';
import ReactDOM from 'react-dom/client';
import { MantineProvider } from '@mantine/core';
import '@mantine/core/styles.css';
import './theme/global.css';
import App from './App.jsx';
import { cssVariablesResolver, theme } from './theme/theme';
import AuthProvider from './auth/AuthProvider.jsx';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AuthProvider>
      <MantineProvider
        theme={theme}
        cssVariablesResolver={cssVariablesResolver}
        forceColorScheme="light"
      >
        <App />
      </MantineProvider>
    </AuthProvider>
  </React.StrictMode>
);
