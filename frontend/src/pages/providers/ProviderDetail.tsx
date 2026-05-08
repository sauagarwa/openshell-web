import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Breadcrumb,
  BreadcrumbItem,
  Button,
  Card,
  CardBody,
  DescriptionList,
  DescriptionListDescription,
  DescriptionListGroup,
  DescriptionListTerm,
  Form,
  FormGroup,
  Modal,
  PageSection,
  Split,
  SplitItem,
  TextInput,
  Title,
} from '@patternfly/react-core';
import { providerApi } from '../../api/client';
import { ConfirmModal } from '../../components/ConfirmModal';
import type { Provider } from '../../api/types';

export const ProviderDetail: React.FC = () => {
  const { name } = useParams<{ name: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [showDelete, setShowDelete] = useState(false);
  const [showUpdate, setShowUpdate] = useState(false);
  const [updateCredentials, setUpdateCredentials] = useState<
    Record<string, string>
  >({});

  const { data: provider, isError } = useQuery<Provider>({
    queryKey: ['provider', name],
    queryFn: () => providerApi.get(name!),
    enabled: !!name,
  });

  const deleteMutation = useMutation({
    mutationFn: () => providerApi.delete(name!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['providers'] });
      navigate('/providers');
    },
  });

  const updateMutation = useMutation({
    mutationFn: () =>
      providerApi.update(name!, { credentials: updateCredentials }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['provider', name] });
      setShowUpdate(false);
      setUpdateCredentials({});
    },
  });

  if (!name) return null;

  return (
    <PageSection className="os-page-section">
      <Breadcrumb className="os-breadcrumb">
        <BreadcrumbItem
          onClick={() => navigate('/providers')}
          component="button"
        >
          Providers
        </BreadcrumbItem>
        <BreadcrumbItem isActive>{name}</BreadcrumbItem>
      </Breadcrumb>

      <Split hasGutter style={{ marginBottom: '1.5rem' }}>
        <SplitItem isFilled>
          <Title headingLevel="h1" size="2xl">
            {name}
          </Title>
        </SplitItem>
        <SplitItem>
          <Button variant="secondary" onClick={() => setShowUpdate(true)}>
            Update Credentials
          </Button>
        </SplitItem>
        <SplitItem>
          <Button variant="danger" onClick={() => setShowDelete(true)}>
            Delete
          </Button>
        </SplitItem>
      </Split>

      {isError && (
        <Alert variant="danger" title="Failed to load provider" isInline />
      )}

      {provider && (
        <Card>
          <CardBody>
            <DescriptionList isHorizontal>
              <DescriptionListGroup>
                <DescriptionListTerm>Name</DescriptionListTerm>
                <DescriptionListDescription>
                  {provider.metadata.name}
                </DescriptionListDescription>
              </DescriptionListGroup>
              <DescriptionListGroup>
                <DescriptionListTerm>Type</DescriptionListTerm>
                <DescriptionListDescription>
                  {provider.type}
                </DescriptionListDescription>
              </DescriptionListGroup>
              <DescriptionListGroup>
                <DescriptionListTerm>Created</DescriptionListTerm>
                <DescriptionListDescription>
                  {new Date(provider.metadata.created_at_ms).toLocaleString()}
                </DescriptionListDescription>
              </DescriptionListGroup>
              <DescriptionListGroup>
                <DescriptionListTerm>Credentials</DescriptionListTerm>
                <DescriptionListDescription>
                  {Object.keys(provider.credentials).map((key) => (
                    <div key={key}>
                      <strong>{key}:</strong>{' '}
                      <code>{'*'.repeat(12)}</code>
                    </div>
                  ))}
                </DescriptionListDescription>
              </DescriptionListGroup>
              {provider.config && (
                <DescriptionListGroup>
                  <DescriptionListTerm>Config</DescriptionListTerm>
                  <DescriptionListDescription>
                    <pre style={{ fontSize: '0.85rem' }}>
                      {JSON.stringify(provider.config, null, 2)}
                    </pre>
                  </DescriptionListDescription>
                </DescriptionListGroup>
              )}
            </DescriptionList>
          </CardBody>
        </Card>
      )}

      {/* Update Credentials Modal */}
      <Modal
        isOpen={showUpdate}
        onClose={() => setShowUpdate(false)}
        aria-label="Update Credentials"
        variant="medium"
        title="Update Credentials"
        actions={[
          <Button
            key="update"
            variant="primary"
            onClick={() => updateMutation.mutate()}
            isLoading={updateMutation.isPending}
          >
            Update
          </Button>,
          <Button key="cancel" variant="link" onClick={() => setShowUpdate(false)}>
            Cancel
          </Button>,
        ]}
      >
        {updateMutation.isError && (
          <Alert
            variant="danger"
            title="Failed to update"
            isInline
            style={{ marginBottom: '1rem' }}
          >
            {(updateMutation.error as Error).message}
          </Alert>
        )}
        <Form>
          {provider &&
            Object.keys(provider.credentials).map((key) => (
              <FormGroup key={key} label={key} fieldId={`update-${key}`}>
                <TextInput
                  id={`update-${key}`}
                  type="password"
                  value={updateCredentials[key] ?? ''}
                  onChange={(_e, val) =>
                    setUpdateCredentials((prev) => ({
                      ...prev,
                      [key]: val,
                    }))
                  }
                  placeholder="Enter new value"
                />
              </FormGroup>
            ))}
        </Form>
      </Modal>

      <ConfirmModal
        isOpen={showDelete}
        title="Delete Provider"
        message={`Are you sure you want to delete provider "${name}"?`}
        variant="danger"
        confirmText="Delete"
        onConfirm={() => deleteMutation.mutate()}
        onCancel={() => setShowDelete(false)}
      />
    </PageSection>
  );
};
