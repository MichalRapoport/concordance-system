import { useState } from 'react';
import { Alert, Button, FileButton, Group, SimpleGrid } from '@mantine/core';
import { AlertTriangle, Download, FileCode, Upload } from 'lucide-react';
import { exportBackup, importBackup } from '../../api/xml';
import { getErrorMessage } from '../../api/documents';
import { downloadText } from '../SubIndexExport/subIndexFile';
import ErrorBanner from '../WordIndex/ErrorBanner';
import './XmlBackup.css';

// The restored row counts worth showing after an import.
const RESTORED_STATS = [
  { key: 'documents', label: 'Texts' },
  { key: 'words', label: 'Words' },
  { key: 'document_lines', label: 'Lines' },
  { key: 'occurrences', label: 'Occurrences' },
  { key: 'word_groups', label: 'Word groups' },
  { key: 'expressions', label: 'Expressions' },
];

function ExportPanel() {
  const [isExporting, setIsExporting] = useState(false);
  const [error, setError] = useState(null);

  async function handleExport() {
    setIsExporting(true);
    setError(null);
    try {
      const { text, fileName } = await exportBackup();
      downloadText(text, fileName, 'application/xml');
    } catch (exportError) {
      setError(getErrorMessage(exportError, 'Failed to export the database.'));
    } finally {
      setIsExporting(false);
    }
  }

  return (
    <section className="sheet xb-panel reveal" style={{ '--i': 2 }}>
      <div className="eyebrow">Export</div>
      <h2 className="xb-title display">Save a backup</h2>
      <p className="xb-text">
        Download every text, word, word group and expression as one XML file. Keep it as a
        backup, or load it into another database system.
      </p>
      <Button
        color="dark"
        radius={0}
        loading={isExporting}
        leftSection={<Download size={15} />}
        onClick={handleExport}
      >
        Download XML backup
      </Button>
      {error && <ErrorBanner error={error} />}
    </section>
  );
}

function ImportPanel({ onImported }) {
  const [file, setFile] = useState(null); // { name, content }
  const [isImporting, setIsImporting] = useState(false);
  const [counts, setCounts] = useState(null);
  const [error, setError] = useState(null);

  async function chooseFile(selected) {
    if (!selected) return;
    setError(null);
    setCounts(null);
    try {
      setFile({ name: selected.name, content: await selected.text() });
    } catch {
      setError('Could not read the file.');
    }
  }

  async function handleImport() {
    setIsImporting(true);
    setError(null);
    try {
      setCounts(await importBackup(file.content));
      setFile(null);
      onImported?.();
    } catch (importError) {
      setError(getErrorMessage(importError, 'Failed to import the backup.'));
    } finally {
      setIsImporting(false);
    }
  }

  return (
    <section className="sheet xb-panel reveal" style={{ '--i': 3 }}>
      <div className="eyebrow">Import</div>
      <h2 className="xb-title display">Rebuild from a backup</h2>
      <p className="xb-text">
        Load an XML backup to restore the database exactly as it was when the backup was made.
      </p>

      {!file && (
        <FileButton onChange={chooseFile} accept=".xml,application/xml,text/xml">
          {(props) => (
            <Button {...props} variant="outline" color="dark" radius={0} leftSection={<Upload size={15} />}>
              Choose .xml file
            </Button>
          )}
        </FileButton>
      )}

      {file && (
        <>
          <Group gap="sm" wrap="nowrap" className="xb-file">
            <FileCode size={22} strokeWidth={1.5} color="var(--vermilion)" />
            <div className="xb-file-name">{file.name}</div>
          </Group>
          <Alert
            color="red"
            radius={0}
            icon={<AlertTriangle size={18} />}
            title="This replaces all current data"
            mb="md"
          >
            Every text, word group and expression now in the database is deleted and replaced by
            the backup’s contents. If the file is invalid, nothing is changed.
          </Alert>
          <Group>
            <Button color="red" radius={0} loading={isImporting} onClick={handleImport}>
              Replace all data
            </Button>
            <Button variant="default" radius={0} disabled={isImporting} onClick={() => setFile(null)}>
              Cancel
            </Button>
          </Group>
        </>
      )}

      {error && <ErrorBanner error={error} />}

      {counts && (
        <div className="xb-result">
          <div className="eyebrow" style={{ color: 'var(--vermilion)' }}>
            Database restored
          </div>
          <SimpleGrid cols={{ base: 2, sm: 3 }} spacing="md" mt="sm">
            {RESTORED_STATS.map(({ key, label }) => (
              <div key={key} className="stat">
                <div className="stat-value">{(counts[key] ?? 0).toLocaleString()}</div>
                <div className="eyebrow">{label}</div>
              </div>
            ))}
          </SimpleGrid>
        </div>
      )}
    </section>
  );
}

export default function XmlBackup({ onImported }) {
  return (
    <div>
      <div className="eyebrow reveal" style={{ '--i': 1, marginBottom: 16 }}>
        Back up the whole database to XML, or rebuild it from a backup
      </div>
      <div className="xb-grid">
        <ExportPanel />
        <ImportPanel onImported={onImported} />
      </div>
    </div>
  );
}
