import { Text } from '@mantine/core';
import { modals } from '@mantine/modals';
import { notifications } from '@mantine/notifications';
import { AlertCircle, Check, LogOut } from 'lucide-react';
import { getErrorMessage } from './api';

// Short pop-ups for the result of an action (save, delete, import). Errors
// stay until closed or 8 s pass; successes leave after 3 s.

export function notifyError(title, error, fallback) {
  notifications.show({
    title,
    message: typeof error === 'string' ? error : getErrorMessage(error, fallback),
    color: 'red',
    icon: <AlertCircle size={18} />,
    autoClose: 8000,
  });
}

export function notifySuccess(title, message) {
  notifications.show({
    title,
    message,
    color: 'teal',
    icon: <Check size={18} />,
    autoClose: 3000,
  });
}

export function notifySessionEnded() {
  notifications.show({
    id: 'session-ended',
    title: 'You were signed out',
    message: 'Your session ended. Sign in again to continue.',
    color: 'gray',
    icon: <LogOut size={18} />,
    autoClose: 6000,
  });
}

// Asks before something that cannot be undone. Resolves true on confirm.
export function confirmDanger({ title, message, confirmLabel = 'Delete' }) {
  return new Promise((resolve) => {
    modals.openConfirmModal({
      title,
      centered: true,
      radius: 'lg',
      children: (
        <Text size="sm" c="dimmed">
          {message}
        </Text>
      ),
      labels: { confirm: confirmLabel, cancel: 'Cancel' },
      confirmProps: { color: 'red' },
      onConfirm: () => resolve(true),
      onCancel: () => resolve(false),
      onClose: () => resolve(false),
    });
  });
}
