import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { Dashboard } from './Dashboard';

const mockFetch = vi.fn();
vi.stubGlobal('fetch', mockFetch);

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function renderDashboard() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  mockFetch.mockReset();
});

describe('Dashboard', () => {
  it('renders the dashboard title', () => {
    mockFetch.mockResolvedValue(jsonResponse([]));
    renderDashboard();
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
  });

  it('renders quick action buttons', () => {
    mockFetch.mockResolvedValue(jsonResponse([]));
    renderDashboard();
    expect(screen.getByText('Create Sandbox')).toBeInTheDocument();
    expect(screen.getByText('View Logs')).toBeInTheDocument();
    expect(screen.getByText('Add Provider')).toBeInTheDocument();
  });

  it('renders section headers', () => {
    mockFetch.mockResolvedValue(jsonResponse([]));
    renderDashboard();
    expect(screen.getByText('Quick Actions')).toBeInTheDocument();
  });

  it('shows loading state for cards', () => {
    mockFetch.mockReturnValue(new Promise(() => {}));
    renderDashboard();
    const loadingTexts = screen.getAllByText('Loading...');
    expect(loadingTexts.length).toBeGreaterThan(0);
  });

  it('renders gateway status after data loads', async () => {
    mockFetch.mockImplementation((url: string) => {
      if (url === '/api/status') {
        return jsonResponse({ status: 'HEALTHY', version: '1.2.3' });
      }
      if (url === '/api/sandboxes') {
        return jsonResponse([]);
      }
      if (url === '/api/providers') {
        return jsonResponse([]);
      }
      if (url === '/api/inference') {
        return jsonResponse({ provider_name: 'openai', model_id: 'gpt-4' });
      }
      return jsonResponse([]);
    });

    renderDashboard();
    expect(await screen.findByText('1.2.3')).toBeInTheDocument();
  });

  it('renders sandbox count after data loads', async () => {
    mockFetch.mockImplementation((url: string) => {
      if (url === '/api/status') {
        return jsonResponse({ status: 'HEALTHY', version: '1.0' });
      }
      if (url === '/api/sandboxes') {
        return jsonResponse([
          { metadata: { name: 'sb1', id: '1', created_at_ms: 1000 }, phase: 'READY', current_policy_version: 0 },
          { metadata: { name: 'sb2', id: '2', created_at_ms: 2000 }, phase: 'READY', current_policy_version: 0 },
        ]);
      }
      if (url === '/api/providers') {
        return jsonResponse([]);
      }
      if (url === '/api/inference') {
        return jsonResponse({});
      }
      return jsonResponse([]);
    });

    renderDashboard();
    const totals = await screen.findAllByText('2');
    expect(totals.length).toBeGreaterThanOrEqual(1);
  });
});
