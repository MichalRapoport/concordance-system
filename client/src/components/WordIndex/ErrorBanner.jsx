export default function ErrorBanner({ error }) {
  return <div style={{ padding: 16, color: 'var(--vermilion)', fontSize: 14 }}>Error: {error}</div>;
}
