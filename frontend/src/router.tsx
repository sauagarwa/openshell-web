import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AppLayout } from './App';
import { Dashboard } from './pages/Dashboard';
import { SandboxList } from './pages/sandboxes/SandboxList';
import { SandboxCreate } from './pages/sandboxes/SandboxCreate';
import { SandboxDetail } from './pages/sandboxes/SandboxDetail';
import { SandboxExec } from './pages/sandboxes/SandboxExec';
import { ProviderList } from './pages/providers/ProviderList';
import { ProviderCreate } from './pages/providers/ProviderCreate';
import { ProviderDetail } from './pages/providers/ProviderDetail';
import { GatewayList } from './pages/gateways/GatewayList';
import { GatewayAdd } from './pages/gateways/GatewayAdd';
import { PolicyView } from './pages/policies/PolicyView';
import { PolicyEditor } from './pages/policies/PolicyEditor';
import { PolicyHistory } from './pages/policies/PolicyHistory';
import { DraftReview } from './pages/policies/DraftReview';
import { Settings } from './pages/settings/Settings';
import { InferenceConfig } from './pages/inference/InferenceConfig';
import { LogViewer } from './pages/logs/LogViewer';
import { DoctorCheck } from './pages/doctor/DoctorCheck';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppLayout />,
    children: [
      { index: true, element: <Navigate to="/dashboard" replace /> },
      { path: 'dashboard', element: <Dashboard /> },

      // Sandboxes
      { path: 'sandboxes', element: <SandboxList /> },
      { path: 'sandboxes/create', element: <SandboxCreate /> },
      { path: 'sandboxes/:name', element: <SandboxDetail /> },
      { path: 'sandboxes/:name/exec', element: <SandboxExec /> },
      { path: 'sandboxes/:name/logs', element: <LogViewer /> },
      { path: 'sandboxes/:name/policy', element: <PolicyView /> },
      { path: 'sandboxes/:name/policy/edit', element: <PolicyEditor /> },
      { path: 'sandboxes/:name/policy/history', element: <PolicyHistory /> },
      { path: 'sandboxes/:name/drafts', element: <DraftReview /> },
      { path: 'sandboxes/:name/settings', element: <Settings /> },

      // Providers
      { path: 'providers', element: <ProviderList /> },
      { path: 'providers/create', element: <ProviderCreate /> },
      { path: 'providers/:name', element: <ProviderDetail /> },

      // Gateways
      { path: 'gateways', element: <GatewayList /> },
      { path: 'gateways/add', element: <GatewayAdd /> },

      // Global policies & settings
      { path: 'policies/global', element: <PolicyView /> },
      { path: 'policies/global/edit', element: <PolicyEditor /> },
      { path: 'policies/global/history', element: <PolicyHistory /> },
      { path: 'settings/global', element: <Settings /> },

      // Inference
      { path: 'inference', element: <InferenceConfig /> },

      // Logs
      { path: 'logs', element: <LogViewer /> },

      // Doctor
      { path: 'doctor', element: <DoctorCheck /> },
    ],
  },
]);
