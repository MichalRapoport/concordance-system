import { ActionIcon, Group, Text } from '@mantine/core';
import { ChevronFirst, ChevronLast, ChevronLeft, ChevronRight } from 'lucide-react';

function NavButton({ icon: Icon, title, disabled, onClick }) {
  return (
    <ActionIcon
      variant="subtle"
      color="dark"
      title={title}
      aria-label={title}
      disabled={disabled}
      onClick={onClick}
    >
      <Icon size={16} />
    </ActionIcon>
  );
}

// Generic first/prev/next/last navigation over `total` items; `index` is zero-based.
export default function PaginationControls({ index, total, onChange, label = 'occurrence' }) {
  const atStart = index <= 0;
  const atEnd = index >= total - 1;
  const go = (next) => onChange(Math.min(Math.max(next, 0), total - 1));

  return (
    <Group gap={6} align="center" wrap="nowrap">
      <NavButton
        icon={ChevronFirst}
        title={`First ${label}`}
        disabled={atStart}
        onClick={() => go(0)}
      />
      <NavButton
        icon={ChevronLeft}
        title={`Previous ${label}`}
        disabled={atStart}
        onClick={() => go(index - 1)}
      />
      <Text size="sm" style={{ fontFamily: 'var(--font-mono)', minWidth: 72, textAlign: 'center' }}>
        {total === 0 ? '0 / 0' : `${index + 1} / ${total}`}
      </Text>
      <NavButton
        icon={ChevronRight}
        title={`Next ${label}`}
        disabled={atEnd}
        onClick={() => go(index + 1)}
      />
      <NavButton
        icon={ChevronLast}
        title={`Last ${label}`}
        disabled={atEnd}
        onClick={() => go(total - 1)}
      />
    </Group>
  );
}
