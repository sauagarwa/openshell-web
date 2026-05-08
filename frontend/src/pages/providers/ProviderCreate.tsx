import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ActionGroup,
  Alert,
  Button,
  Form,
  FormGroup,
  FormHelperText,
  FormSelect,
  FormSelectOption,
  HelperText,
  HelperTextItem,
  PageSection,
  TextInput,
  Title,
} from '@patternfly/react-core';
import { profileApi, providerApi } from '../../api/client';
import type { ProviderProfile } from '../../api/types';

export const ProviderCreate: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [name, setName] = useState('');
  const [selectedType, setSelectedType] = useState('');
  const [credentials, setCredentials] = useState<Record<string, string>>({});

  const { data: profiles = [] } = useQuery<ProviderProfile[]>({
    queryKey: ['profiles'],
    queryFn: profileApi.list,
  });

  const selectedProfile = profiles.find((p) => p.name === selectedType);

  const createMutation = useMutation({
    mutationFn: () =>
      providerApi.create({
        name,
        type: selectedType,
        credentials,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['providers'] });
      navigate('/providers');
    },
  });

  const handleTypeChange = (type: string) => {
    setSelectedType(type);
    setCredentials({});
  };

  const updateCredential = (key: string, value: string) => {
    setCredentials((prev) => ({ ...prev, [key]: value }));
  };

  const isValid =
    name.trim() &&
    selectedType &&
    (selectedProfile?.credentials ?? [])
      .filter((c) => c.required)
      .every((c) => credentials[c.name]?.trim());

  return (
    <PageSection className="os-page-section">
      <Title headingLevel="h1" size="2xl" style={{ marginBottom: '1rem' }}>
        Create Provider
      </Title>

      {createMutation.isError && (
        <Alert
          variant="danger"
          title="Failed to create provider"
          isInline
          style={{ marginBottom: '1rem' }}
        >
          {(createMutation.error as Error).message}
        </Alert>
      )}

      <Form style={{ maxWidth: '600px' }}>
        <FormGroup label="Name" isRequired fieldId="provider-name">
          <TextInput
            id="provider-name"
            value={name}
            onChange={(_e, val) => setName(val)}
            placeholder="my-provider"
          />
        </FormGroup>

        <FormGroup label="Type" isRequired fieldId="provider-type">
          <FormSelect
            id="provider-type"
            value={selectedType}
            onChange={(_e, val) => handleTypeChange(val)}
          >
            <FormSelectOption value="" label="Select a type..." isDisabled />
            {profiles.map((p) => (
              <FormSelectOption
                key={p.name}
                value={p.name}
                label={`${p.displayName} (${p.category})`}
              />
            ))}
          </FormSelect>
        </FormGroup>

        {selectedProfile && (
          <>
            {selectedProfile.description && (
              <p style={{ color: '#aaa', marginBottom: '1rem' }}>
                {selectedProfile.description}
              </p>
            )}
            {selectedProfile.credentials.map((cred) => (
              <FormGroup
                key={cred.name}
                label={cred.label}
                isRequired={cred.required}
                fieldId={`cred-${cred.name}`}
              >
                <TextInput
                  id={`cred-${cred.name}`}
                  type={cred.sensitive ? 'password' : 'text'}
                  value={credentials[cred.name] ?? ''}
                  onChange={(_e, val) => updateCredential(cred.name, val)}
                  placeholder={cred.label}
                />
                {cred.description && (
                  <FormHelperText>
                    <HelperText>
                      <HelperTextItem>{cred.description}</HelperTextItem>
                    </HelperText>
                  </FormHelperText>
                )}
              </FormGroup>
            ))}
          </>
        )}

        <ActionGroup>
          <Button
            variant="primary"
            onClick={() => createMutation.mutate()}
            isDisabled={!isValid || createMutation.isPending}
            isLoading={createMutation.isPending}
          >
            Create
          </Button>
          <Button variant="link" onClick={() => navigate('/providers')}>
            Cancel
          </Button>
        </ActionGroup>
      </Form>
    </PageSection>
  );
};
