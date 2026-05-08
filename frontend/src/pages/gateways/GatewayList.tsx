import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Badge,
  Button,
  EmptyState,
  EmptyStateBody,
  PageSection,
  Spinner,
  Title,
  Toolbar,
  ToolbarContent,
  ToolbarItem,
} from '@patternfly/react-core';
import {
  Table,
  Thead,
  Tr,
  Th,
  Tbody,
  Td,
} from '@patternfly/react-table';
import {
  CheckCircleIcon,
  PlusCircleIcon,
  StarIcon,
  TimesCircleIcon,
} from '@patternfly/react-icons';
import { gatewayApi } from '../../api/client';
import { ConfirmModal } from '../../components/ConfirmModal';
import type { GatewayInfo } from '../../api/types';

export const GatewayList: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [removeTarget, setRemoveTarget] = useState<string | null>(null);

  const {
    data: gateways = [],
    isLoading,
    isError,
    error,
  } = useQuery<GatewayInfo[]>({
    queryKey: ['gateways'],
    queryFn: gatewayApi.list,
  });

  const selectMutation = useMutation({
    mutationFn: gatewayApi.select,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['gateways'] });
    },
  });

  const removeMutation = useMutation({
    mutationFn: gatewayApi.remove,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['gateways'] });
      setRemoveTarget(null);
    },
  });

  if (isLoading) {
    return (
      <PageSection className="os-page-section">
        <Spinner aria-label="Loading gateways" />
      </PageSection>
    );
  }

  if (isError) {
    return (
      <PageSection className="os-page-section">
        <Alert variant="danger" title="Failed to load gateways" isInline>
          {(error as Error).message}
        </Alert>
      </PageSection>
    );
  }

  return (
    <PageSection className="os-page-section">
      <Title headingLevel="h1" size="2xl" style={{ marginBottom: '1rem' }}>
        Gateways
      </Title>

      <Toolbar>
        <ToolbarContent>
          <ToolbarItem>
            <Button
              variant="primary"
              icon={<PlusCircleIcon />}
              onClick={() => navigate('/gateways/add')}
            >
              Add Gateway
            </Button>
          </ToolbarItem>
        </ToolbarContent>
      </Toolbar>

      {gateways.length === 0 ? (
        <EmptyState>
          <Title headingLevel="h4" size="lg">
            No gateways registered
          </Title>
          <EmptyStateBody>
            Add a gateway to connect the console to an OpenShell gateway
            instance.
          </EmptyStateBody>
          <Button
            variant="primary"
            onClick={() => navigate('/gateways/add')}
          >
            Add Gateway
          </Button>
        </EmptyState>
      ) : (
        <Table aria-label="Gateway list" variant="compact">
          <Thead>
            <Tr>
              <Th>Name</Th>
              <Th>Endpoint</Th>
              <Th>Auth Mode</Th>
              <Th>Status</Th>
              <Th>Active</Th>
              <Th>Actions</Th>
            </Tr>
          </Thead>
          <Tbody>
            {gateways.map((gw) => (
              <Tr key={gw.name}>
                <Td dataLabel="Name">{gw.name}</Td>
                <Td dataLabel="Endpoint">
                  <code style={{ fontSize: '0.85rem' }}>{gw.endpoint}</code>
                </Td>
                <Td dataLabel="Auth Mode">{gw.authMode}</Td>
                <Td dataLabel="Status">
                  {gw.status?.status === 'HEALTHY' ? (
                    <CheckCircleIcon color="#3e8635" />
                  ) : (
                    <TimesCircleIcon color="#c9190b" />
                  )}
                </Td>
                <Td dataLabel="Active">
                  {gw.active ? (
                    <Badge>
                      <StarIcon color="#f0ab00" /> Active
                    </Badge>
                  ) : null}
                </Td>
                <Td dataLabel="Actions" isActionCell>
                  {!gw.active && (
                    <Button
                      variant="link"
                      size="sm"
                      isLoading={selectMutation.isPending}
                      onClick={() => selectMutation.mutate(gw.name)}
                    >
                      Select Active
                    </Button>
                  )}
                  <Button
                    variant="link"
                    size="sm"
                    onClick={() => navigate(`/gateways/${gw.name}`)}
                  >
                    View Info
                  </Button>
                  <Button
                    variant="link"
                    isDanger
                    size="sm"
                    onClick={() => setRemoveTarget(gw.name)}
                  >
                    Remove
                  </Button>
                </Td>
              </Tr>
            ))}
          </Tbody>
        </Table>
      )}

      <ConfirmModal
        isOpen={!!removeTarget}
        title="Remove Gateway"
        message={`Are you sure you want to remove gateway "${removeTarget}"?`}
        variant="danger"
        confirmText="Remove"
        onConfirm={() => removeTarget && removeMutation.mutate(removeTarget)}
        onCancel={() => setRemoveTarget(null)}
      />
    </PageSection>
  );
};
