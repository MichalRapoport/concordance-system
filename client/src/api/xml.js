import { api } from '../services/api';

const FALLBACK_FILE_NAME = 'concordance-backup.xml';

// The whole database as XML text, with the file name the server suggests.
export async function exportBackup() {
  const response = await api.get('/xml/export', { responseType: 'text' });
  const disposition = response.headers['content-disposition'] ?? '';
  const fileName = /filename="?([^";]+)"?/.exec(disposition)?.[1] ?? FALLBACK_FILE_NAME;
  return { text: response.data, fileName };
}

// Replaces the whole database with the backup. Resolves to the number of
// rows restored per table.
export async function importBackup(xmlText) {
  const { data } = await api.post('/xml/import', xmlText, {
    headers: { 'Content-Type': 'application/xml' },
  });
  return data.counts;
}
