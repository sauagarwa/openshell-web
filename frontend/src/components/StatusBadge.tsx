import React from 'react';
import { Label } from '@patternfly/react-core';
import type { SandboxPhase } from '../api/types';

interface StatusBadgeProps {
  phase: SandboxPhase;
  isCompact?: boolean;
}

const PHASE_CONFIG: Record<
  SandboxPhase,
  { color: 'blue' | 'green' | 'red' | 'orange' | 'grey'; label: string }
> = {
  PROVISIONING: { color: 'blue', label: 'Provisioning' },
  READY: { color: 'green', label: 'Ready' },
  ERROR: { color: 'red', label: 'Error' },
  DELETING: { color: 'orange', label: 'Deleting' },
  UNKNOWN: { color: 'grey', label: 'Unknown' },
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  phase,
  isCompact = false,
}) => {
  const safePhase = phase || 'UNKNOWN';
  const config = PHASE_CONFIG[safePhase] ?? PHASE_CONFIG.UNKNOWN;

  return (
    <Label
      color={config.color}
      isCompact={isCompact}
      className={`os-status-badge--${safePhase.toLowerCase()}`}
    >
      {config.label}
    </Label>
  );
};
