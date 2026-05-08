import React, { createContext, useContext, useState, useCallback, useMemo } from 'react';

interface GatewayContextValue {
  gatewayEndpoint: string;
  authToken: string | null;
  gatewayName: string;
  setAuthToken: (token: string) => void;
  clearAuth: () => void;
  setGateway: (name: string, endpoint: string) => void;
}

const GatewayContext = createContext<GatewayContextValue | null>(null);

const STORAGE_KEY_TOKEN = 'openshell_auth_token';
const STORAGE_KEY_GATEWAY = 'openshell_gateway_name';
const STORAGE_KEY_ENDPOINT = 'openshell_gateway_endpoint';

export function GatewayProvider({ children }: { children: React.ReactNode }) {
  const [authToken, setAuthTokenState] = useState<string | null>(
    () => localStorage.getItem(STORAGE_KEY_TOKEN),
  );
  const [gatewayName, setGatewayNameState] = useState<string>(
    () => localStorage.getItem(STORAGE_KEY_GATEWAY) || 'local',
  );
  const [gatewayEndpoint, setGatewayEndpointState] = useState<string>(
    () => localStorage.getItem(STORAGE_KEY_ENDPOINT) || 'http://localhost:3001',
  );

  const setAuthToken = useCallback((token: string) => {
    localStorage.setItem(STORAGE_KEY_TOKEN, token);
    setAuthTokenState(token);
  }, []);

  const clearAuth = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY_TOKEN);
    setAuthTokenState(null);
  }, []);

  const setGateway = useCallback((name: string, endpoint: string) => {
    localStorage.setItem(STORAGE_KEY_GATEWAY, name);
    localStorage.setItem(STORAGE_KEY_ENDPOINT, endpoint);
    setGatewayNameState(name);
    setGatewayEndpointState(endpoint);
  }, []);

  const value = useMemo<GatewayContextValue>(
    () => ({
      gatewayEndpoint,
      authToken,
      gatewayName,
      setAuthToken,
      clearAuth,
      setGateway,
    }),
    [gatewayEndpoint, authToken, gatewayName, setAuthToken, clearAuth, setGateway],
  );

  return (
    <GatewayContext.Provider value={value}>{children}</GatewayContext.Provider>
  );
}

export function useGateway(): GatewayContextValue {
  const ctx = useContext(GatewayContext);
  if (!ctx) {
    throw new Error('useGateway must be used within a GatewayProvider');
  }
  return ctx;
}
