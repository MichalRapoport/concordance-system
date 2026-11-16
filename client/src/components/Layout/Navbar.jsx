import { Burger, Group } from '@mantine/core';

// The top bar: the wordmark, and on small screens the burger that opens the sidebar.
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
        <span className="app-brand display">
          Concordance<em>.</em>
        </span>
      </Group>
      <span className="eyebrow app-tagline">A word index for songs &amp; texts</span>
    </Group>
  );
}
