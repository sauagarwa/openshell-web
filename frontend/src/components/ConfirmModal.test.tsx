import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import { ConfirmModal } from './ConfirmModal';

describe('ConfirmModal', () => {
  const defaultProps = {
    title: 'Delete Item',
    message: 'Are you sure?',
    onConfirm: vi.fn(),
    onCancel: vi.fn(),
    isOpen: true,
  };

  it('renders the title and message when open', () => {
    render(<ConfirmModal {...defaultProps} />);
    expect(screen.getByText('Delete Item')).toBeInTheDocument();
    expect(screen.getByText('Are you sure?')).toBeInTheDocument();
  });

  it('does not render content when closed', () => {
    render(<ConfirmModal {...defaultProps} isOpen={false} />);
    expect(screen.queryByText('Are you sure?')).not.toBeInTheDocument();
  });

  it('uses "Confirm" as default confirm button text', () => {
    render(<ConfirmModal {...defaultProps} />);
    expect(screen.getByText('Confirm')).toBeInTheDocument();
  });

  it('uses custom confirm text', () => {
    render(<ConfirmModal {...defaultProps} confirmText="Delete" />);
    expect(screen.getByText('Delete')).toBeInTheDocument();
  });

  it('calls onConfirm when confirm button clicked', async () => {
    const onConfirm = vi.fn();
    render(<ConfirmModal {...defaultProps} onConfirm={onConfirm} />);
    await userEvent.click(screen.getByText('Confirm'));
    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it('calls onCancel when cancel button clicked', async () => {
    const onCancel = vi.fn();
    render(<ConfirmModal {...defaultProps} onCancel={onCancel} />);
    await userEvent.click(screen.getByText('Cancel'));
    expect(onCancel).toHaveBeenCalledOnce();
  });

  describe('typeToConfirm', () => {
    it('disables confirm button until text matches', () => {
      render(
        <ConfirmModal {...defaultProps} typeToConfirm="my-sandbox" />,
      );
      const confirmBtn = screen.getByText('Confirm');
      expect(confirmBtn).toBeDisabled();
    });

    it('enables confirm button when typed text matches', async () => {
      render(
        <ConfirmModal {...defaultProps} typeToConfirm="my-sandbox" />,
      );
      const input = screen.getByLabelText('Confirmation input');
      await userEvent.type(input, 'my-sandbox');
      expect(screen.getByText('Confirm')).toBeEnabled();
    });

    it('does not call onConfirm when text does not match', async () => {
      const onConfirm = vi.fn();
      render(
        <ConfirmModal
          {...defaultProps}
          onConfirm={onConfirm}
          typeToConfirm="my-sandbox"
        />,
      );
      const input = screen.getByLabelText('Confirmation input');
      await userEvent.type(input, 'wrong');
      await userEvent.click(screen.getByText('Confirm'));
      expect(onConfirm).not.toHaveBeenCalled();
    });

    it('shows the type-to-confirm prompt', () => {
      render(
        <ConfirmModal {...defaultProps} typeToConfirm="my-sandbox" />,
      );
      expect(screen.getByText('my-sandbox')).toBeInTheDocument();
    });
  });
});
