import { Burger, Group } from '@mantine/core';
import { AlignLeft } from 'lucide-react';

// The top bar: the logo and name, and on small screens the burger that opens the sidebar.
export default function Navbar({ opened, onToggle }) {
  return (
    <Group className="app-header" h="100%" px="md" justify="space-between" wrap="nowrap">
      <Group gap="sm" wrap="nowrap">
        <Burger
          opened={opened}
          onClick={onToggle}
          hiddenFrom="sm"
          size="sm"
          aria-label={opened ? 'Close navigation' : 'Open navigation'}
        />
        <span className="app-logo" aria-hidden="true">
          <AlignLeft size={18} strokeWidth={2.4} />
        </span>
        <span className="app-brand display">Concordance</span>
      </Group>
      <span className="eyebrow app-tagline">A word index for songs &amp; texts</span>
    </Group>
  );
}
