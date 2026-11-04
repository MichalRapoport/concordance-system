import { Button } from '@mantine/core';

export default function ErrorBanner({ error, onRetry }) {
  return (
    <div style={{ padding: 16, color: 'var(--vermilion)', fontSize: 14 }}>
      <div>Error: {error}</div>
      {onRetry && (
        <Button size="xs" variant="outline" color="red" mt={8} onClick={onRetry}>
          Retry
        </Button>
      )}
    </div>
  );
}
