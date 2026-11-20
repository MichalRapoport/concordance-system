export default function EmptyState({ icon, title, description, children }) {
  return (
    <div style={{ textAlign: 'center', padding: '56px 16px' }}>
      <div style={{ fontSize: '2rem', lineHeight: 1, marginBottom: 12 }}>{icon}</div>
      <div className="display" style={{ fontSize: '1.1rem', color: 'var(--ink)', marginBottom: 4 }}>
        {title}
      </div>
      <div style={{ fontSize: 14, color: 'var(--ink-soft)' }}>{description}</div>
      {children && <div style={{ marginTop: 14 }}>{children}</div>}
    </div>
  );
}
