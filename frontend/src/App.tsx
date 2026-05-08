import React from 'react';
import { RouterProvider, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  Brand,
  Label,
  Masthead,
  MastheadBrand,
  MastheadContent,
  MastheadMain,
  MastheadToggle,
  Nav,
  NavItem,
  NavList,
  Page,
  PageSidebar,
  PageSidebarBody,
  PageToggleButton,
  Toolbar,
  ToolbarContent,
  ToolbarItem,
} from '@patternfly/react-core';
import {
  BarsIcon,
  CogIcon,
  CubesIcon,
  ListIcon,
  ServerIcon,
  ShieldAltIcon,
  HeartbeatIcon,
  RocketIcon,
  TachometerAltIcon,
} from '@patternfly/react-icons';
import { GatewayProvider, useGateway } from './context/GatewayContext';
import { router } from './router';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 2,
      refetchOnWindowFocus: false,
    },
  },
});

// ── Nav items ────────────────────────────────────────────────────────────────

interface NavEntry {
  label: string;
  path: string;
  icon: React.ReactNode;
}

const NAV_ITEMS: NavEntry[] = [
  { label: 'Dashboard', path: '/dashboard', icon: <TachometerAltIcon /> },
  { label: 'Sandboxes', path: '/sandboxes', icon: <CubesIcon /> },
  { label: 'Providers', path: '/providers', icon: <ServerIcon /> },
  { label: 'Gateways', path: '/gateways', icon: <ServerIcon /> },
  { label: 'Policies', path: '/policies/global', icon: <ShieldAltIcon /> },
  { label: 'Settings', path: '/settings/global', icon: <CogIcon /> },
  { label: 'Inference', path: '/inference', icon: <RocketIcon /> },
  { label: 'Logs', path: '/logs', icon: <ListIcon /> },
  { label: 'Doctor', path: '/doctor', icon: <HeartbeatIcon /> },
];

// ── Layout (used by the router) ──────────────────────────────────────────────

export function AppLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { gatewayName } = useGateway();
  const [isSidebarOpen, setIsSidebarOpen] = React.useState(true);

  const isActive = (path: string) => {
    if (path === '/dashboard') return location.pathname === '/dashboard';
    return location.pathname.startsWith(path);
  };

  const masthead = (
    <Masthead>
      <MastheadToggle>
        <PageToggleButton
          variant="plain"
          aria-label="Global navigation"
          isSidebarOpen={isSidebarOpen}
          onSidebarToggle={() => setIsSidebarOpen((v) => !v)}
        >
          <BarsIcon />
        </PageToggleButton>
      </MastheadToggle>
      <MastheadMain>
        <MastheadBrand>
          <Brand
            alt="OpenShell Console"
            heights={{ default: '36px' }}
          >
            <source srcSet="" />
          </Brand>
          <span className="openshell-brand-text">OpenShell Console</span>
        </MastheadBrand>
      </MastheadMain>
      <MastheadContent>
        <Toolbar id="masthead-toolbar" isFullHeight isStatic>
          <ToolbarContent>
            <ToolbarItem>
              <Label color="blue" isCompact>
                {gatewayName}
              </Label>
            </ToolbarItem>
          </ToolbarContent>
        </Toolbar>
      </MastheadContent>
    </Masthead>
  );

  const sidebar = (
    <PageSidebar isSidebarOpen={isSidebarOpen}>
      <PageSidebarBody>
        <Nav aria-label="Main navigation">
          <NavList>
            {NAV_ITEMS.map((item) => (
              <NavItem
                key={item.path}
                isActive={isActive(item.path)}
                onClick={() => navigate(item.path)}
              >
                {item.label}
              </NavItem>
            ))}
          </NavList>
        </Nav>
      </PageSidebarBody>
    </PageSidebar>
  );

  return (
    <Page header={masthead} sidebar={sidebar} isManagedSidebar={false}>
      <Outlet />
    </Page>
  );
}

// ── App root ─────────────────────────────────────────────────────────────────

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <GatewayProvider>
        <RouterProvider router={router} />
      </GatewayProvider>
    </QueryClientProvider>
  );
}
