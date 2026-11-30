import { Button } from '@mantine/core';
import { CloudOff, RotateCw } from 'lucide-react';

// Shown in place of content that could not load: what happened, in plain
// words, and a way to try again. `compact` fits inside a panel or form.
export default function ErrorBanner({ error, onRetry, title = "Couldn't load this", compact = false }) {
  return (
    <div className={`error-state${compact ? ' error-state--compact' : ''}`} role="alert">
      <span className="error-state-icon" aria-hidden="true">
        <CloudOff size={compact ? 16 : 22} />
      </span>
      <div className="error-state-body">
        <div className="error-state-title">{title}</div>
        <div className="error-state-message">{error}</div>
      </div>
      {onRetry && (
        <Button
          className="error-state-retry"
          size="xs"
          variant="default"
          leftSection={<RotateCw size={13} />}
          onClick={onRetry}
        >
          Try again
        </Button>
      )}
    </div>
  );
}
