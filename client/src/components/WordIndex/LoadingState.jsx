export default function LoadingState({ label }) {
  return (
    <div style={{ textAlign: 'center', padding: '40px 16px', color: 'var(--ink-soft)' }}>
      <div className="eyebrow">{label}</div>
    </div>
  );
}
