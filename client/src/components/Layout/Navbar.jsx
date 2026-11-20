import { Avatar, Burger, Button, Group } from '@mantine/core';
import { AlignLeft, LogOut } from 'lucide-react';

// The top bar: the logo and name, the signed-in user with a sign-out button,
// and on small screens the burger that opens the sidebar.
export default function Navbar({ opened, onToggle, user, onLogout }) {
  return (
    <Group h="100%" px="md" justify="space-between" wrap="nowrap">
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
      <Group gap="md" wrap="nowrap">
        <span className="eyebrow app-tagline">A word index for songs &amp; texts</span>
        <Group gap="xs" wrap="nowrap">
          <Avatar src={user.avatar} alt="" size={28} radius="xl" color="brand">
            {user.name?.[0]}
          </Avatar>
          <span className="app-user-name">{user.name}</span>
        </Group>
        <Button
          size="xs"
          variant="default"
          leftSection={<LogOut size={14} aria-hidden="true" />}
          onClick={onLogout}
        >
          Sign out
        </Button>
      </Group>
    </Group>
  );
}
