import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { StatusBadge } from './StatusBadge';
import type { SandboxPhase } from '../api/types';

describe('StatusBadge', () => {
  const phases: Array<{ phase: SandboxPhase; label: string }> = [
    { phase: 'PROVISIONING', label: 'Provisioning' },
    { phase: 'READY', label: 'Ready' },
    { phase: 'ERROR', label: 'Error' },
    { phase: 'DELETING', label: 'Deleting' },
    { phase: 'UNKNOWN', label: 'Unknown' },
  ];

  phases.forEach(({ phase, label }) => {
    it(`renders "${label}" for phase ${phase}`, () => {
      render(<StatusBadge phase={phase} />);
      expect(screen.getByText(label)).toBeInTheDocument();
    });
  });

  it('applies the correct CSS class for each phase', () => {
    const { container } = render(<StatusBadge phase="READY" />);
    expect(container.querySelector('.os-status-badge--ready')).toBeInTheDocument();
  });

  it('falls back to UNKNOWN for null/undefined phase', () => {
    render(<StatusBadge phase={null as unknown as SandboxPhase} />);
    expect(screen.getByText('Unknown')).toBeInTheDocument();
  });

  it('falls back to UNKNOWN for an unrecognized phase string', () => {
    render(<StatusBadge phase={'BOGUS' as SandboxPhase} />);
    expect(screen.getByText('Unknown')).toBeInTheDocument();
  });
});
