import { useEffect, useState } from 'react';
import DocumentLoader from './components/DocumentLoader';

export default function App() {
  const [status, setStatus] = useState('checking...');
  const [lastLoaded, setLastLoaded] = useState(null);

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((d) => setStatus(d.status))
      .catch(() => setStatus('offline'));
  }, []);

  return (
    <main style={{ fontFamily: 'sans-serif', padding: '2rem' }}>
      <h1>Concordance &amp; Text Retrieval System</h1>
      <p>Backend status: {status}</p>

      <DocumentLoader onLoaded={setLastLoaded} />

      {lastLoaded && (
        <p style={{ marginTop: '1rem', color: '#065f46' }}>
          Last loaded document #{lastLoaded.doc_id}: {lastLoaded.file_name}
        </p>
      )}
    </main>
  );
}
