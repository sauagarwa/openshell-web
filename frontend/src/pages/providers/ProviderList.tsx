import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Button,
  PageSection,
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
import { PlusCircleIcon } from '@patternfly/react-icons';
import { providerApi } from '../../api/client';
import { ConfirmModal } from '../../components/ConfirmModal';
import type { Provider } from '../../api/types';

export const ProviderList: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const { data: providers = [], isLoading } = useQuery<Provider[]>({
    queryKey: ['providers'],
    queryFn: providerApi.list,
  });

  const deleteMutation = useMutation({
    mutationFn: providerApi.delete,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['providers'] });
      setDeleteTarget(null);
    },
  });

  return (
    <PageSection className="os-page-section">
      <Title headingLevel="h1" size="2xl" style={{ marginBottom: '1rem' }}>
        Providers
      </Title>

      <Toolbar>
        <ToolbarContent>
          <ToolbarItem>
            <Button
              variant="primary"
              icon={<PlusCircleIcon />}
              onClick={() => navigate('/providers/create')}
            >
              Create Provider
            </Button>
          </ToolbarItem>
        </ToolbarContent>
      </Toolbar>

      <Table aria-label="Provider list" variant="compact">
        <Thead>
          <Tr>
            <Th>Name</Th>
            <Th>Type</Th>
            <Th>Created At</Th>
            <Th>Actions</Th>
          </Tr>
        </Thead>
        <Tbody>
          {isLoading ? (
            <Tr>
              <Td colSpan={4}>Loading...</Td>
            </Tr>
          ) : providers.length === 0 ? (
            <Tr>
              <Td colSpan={4}>
                <div className="os-empty-state">No providers configured</div>
              </Td>
            </Tr>
          ) : (
            providers.map((p) => {
              const pName = p.metadata.name;
              return (
              <Tr
                key={pName}
                isClickable
                onRowClick={() => navigate(`/providers/${pName}`)}
              >
                <Td dataLabel="Name">{pName}</Td>
                <Td dataLabel="Type">{p.type}</Td>
                <Td dataLabel="Created At">
                  {new Date(p.metadata.created_at_ms).toLocaleString()}
                </Td>
                <Td dataLabel="Actions" isActionCell>
                  <Button
                    variant="link"
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      navigate(`/providers/${pName}`);
                    }}
                  >
                    View
                  </Button>
                  <Button
                    variant="link"
                    isDanger
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      setDeleteTarget(pName);
                    }}
                  >
                    Delete
                  </Button>
                </Td>
              </Tr>
              );
            })
          )}
        </Tbody>
      </Table>

      <ConfirmModal
        isOpen={!!deleteTarget}
        title="Delete Provider"
        message={`Are you sure you want to delete provider "${deleteTarget}"?`}
        variant="danger"
        confirmText="Delete"
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget)}
        onCancel={() => setDeleteTarget(null)}
      />
    </PageSection>
  );
};
