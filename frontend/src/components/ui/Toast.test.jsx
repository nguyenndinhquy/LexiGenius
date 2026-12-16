import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nProvider } from '../../i18n';
import { ToastProvider, useToast } from './Toast';

const Trigger = ({ onUndo, onClose }) => {
  const toast = useToast();
  return (
    <button
      type="button"
      onClick={() =>
        toast.show('Deleted apple.', {
          duration: 1000,
          action: { label: 'Undo', onClick: onUndo },
          onClose,
        })
      }
    >
      delete
    </button>
  );
};

const setup = () => {
  const onUndo = vi.fn();
  const onClose = vi.fn();
  render(
    <I18nProvider initialLanguage="en">
      <ToastProvider>
        <Trigger onUndo={onUndo} onClose={onClose} />
      </ToastProvider>
    </I18nProvider>
  );
  return { onUndo, onClose };
};

describe('Toast', () => {
  it('runs the action, then closes', async () => {
    const user = userEvent.setup();
    const { onUndo, onClose } = setup();
    await user.click(screen.getByRole('button', { name: 'delete' }));
    expect(screen.getByRole('status')).toHaveTextContent('Deleted apple.');

    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(onUndo).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('closes by itself after its duration', () => {
    vi.useFakeTimers();
    try {
      const { onUndo, onClose } = setup();
      act(() => screen.getByRole('button', { name: 'delete' }).click());
      act(() => vi.advanceTimersByTime(1000));
      expect(onClose).toHaveBeenCalledTimes(1);
      expect(onUndo).not.toHaveBeenCalled();
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });
});
