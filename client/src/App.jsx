import { useEffect, useState } from 'react';
import DocumentLoader from './components/DocumentLoader';
import WordIndex from './components/WordIndex';
import { colors } from './theme/colors';

export default function App() {
  const [backendStatus, setBackendStatus] = useState('checking...');
  const [loadedDocuments, setLoadedDocuments] = useState([]);

  useEffect(() => {
    fetch('/api/health')
      .then((response) => response.json())
      .then((data) => setBackendStatus(data.status))
      .catch(() => setBackendStatus('offline'));
  }, []);

  function handleDocumentLoaded(doc) {
    setLoadedDocuments((prev) => [...prev, doc]);
  }

  return (
    <main style={{ fontFamily: 'sans-serif', padding: '2rem', maxWidth: 900 }}>
      <h1>Concordance &amp; Text Retrieval System</h1>
      <p style={{ color: colors.hintText }}>Backend: {backendStatus}</p>

      <DocumentLoader onLoaded={handleDocumentLoaded} />

      <WordIndex documents={loadedDocuments} />
    </main>
  );
}
