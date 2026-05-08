import React, { useState } from 'react';
import {
  Button,
  Modal,
  TextInput,
} from '@patternfly/react-core';

interface ConfirmModalProps {
  title: string;
  message: string;
  onConfirm: () => void;
  onCancel: () => void;
  isOpen: boolean;
  variant?: 'danger' | 'warning';
  confirmText?: string;
  typeToConfirm?: string;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  title,
  message,
  onConfirm,
  onCancel,
  isOpen,
  variant = 'danger',
  confirmText = 'Confirm',
  typeToConfirm,
}) => {
  const [typed, setTyped] = useState('');

  const canConfirm = typeToConfirm ? typed === typeToConfirm : true;

  const handleConfirm = () => {
    if (canConfirm) {
      setTyped('');
      onConfirm();
    }
  };

  const handleCancel = () => {
    setTyped('');
    onCancel();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleCancel}
      aria-label={title}
      variant="small"
      title={title}
      actions={[
        <Button
          key="confirm"
          variant={variant === 'danger' ? 'danger' : 'warning'}
          onClick={handleConfirm}
          isDisabled={!canConfirm}
        >
          {confirmText}
        </Button>,
        <Button key="cancel" variant="link" onClick={handleCancel}>
          Cancel
        </Button>,
      ]}
    >
      <p>{message}</p>
      {typeToConfirm && (
        <div style={{ marginTop: '1rem' }}>
          <p style={{ marginBottom: '0.5rem' }}>
            Type <strong>{typeToConfirm}</strong> to confirm:
          </p>
          <TextInput
            value={typed}
            onChange={(_event, val) => setTyped(val)}
            aria-label="Confirmation input"
          />
        </div>
      )}
    </Modal>
  );
};
