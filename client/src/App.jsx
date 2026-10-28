import { useEffect, useState } from 'react';
import DocumentLoader from './components/DocumentLoader';
import { colors } from './theme/colors';

export default function App() {
  const [backendStatus, setBackendStatus] = useState('checking...');
  const [lastLoadedDocument, setLastLoadedDocument] = useState(null);

  useEffect(() => {
    fetch('/api/health')
      .then((response) => response.json())
      .then((data) => setBackendStatus(data.status))
      .catch(() => setBackendStatus('offline'));
  }, []);

  return (
    <main style={{ fontFamily: 'sans-serif', padding: '2rem' }}>
      <h1>Concordance &amp; Text Retrieval System</h1>
      <p>Backend status: {backendStatus}</p>

      <DocumentLoader onLoaded={setLastLoadedDocument} />

      {lastLoadedDocument && (
        <p style={{ marginTop: '1rem', color: colors.successText }}>
          Last loaded document #{lastLoadedDocument.doc_id}: {lastLoadedDocument.file_name}
        </p>
      )}
    </main>
  );
}
