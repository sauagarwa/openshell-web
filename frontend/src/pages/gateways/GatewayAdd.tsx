import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ActionGroup,
  Alert,
  Button,
  ExpandableSection,
  Form,
  FormGroup,
  FormHelperText,
  HelperText,
  HelperTextItem,
  PageSection,
  Switch,
  TextInput,
  Title,
} from '@patternfly/react-core';
import { gatewayApi } from '../../api/client';

export const GatewayAdd: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [endpoint, setEndpoint] = useState('');
  const [name, setName] = useState('');
  const [local, setLocal] = useState(false);
  const [oidcExpanded, setOidcExpanded] = useState(false);
  const [issuer, setIssuer] = useState('');
  const [clientId, setClientId] = useState('');
  const [audience, setAudience] = useState('');
  const [scopes, setScopes] = useState('');

  const addMutation = useMutation({
    mutationFn: () => {
      const oidc =
        issuer.trim() || clientId.trim()
          ? {
              issuer: issuer.trim(),
              clientId: clientId.trim(),
              audience: audience.trim() || undefined,
              scopes: scopes.trim()
                ? scopes.split(',').map((s) => s.trim())
                : undefined,
            }
          : undefined;

      return gatewayApi.add({
        endpoint: endpoint.trim(),
        name: name.trim(),
        local: local || undefined,
        oidc,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['gateways'] });
      navigate('/gateways');
    },
  });

  const isValid = endpoint.trim().length > 0;

  return (
    <PageSection className="os-page-section">
      <Title headingLevel="h1" size="2xl" style={{ marginBottom: '1rem' }}>
        Add Gateway
      </Title>

      {addMutation.isError && (
        <Alert
          variant="danger"
          title="Failed to add gateway"
          isInline
          style={{ marginBottom: '1rem' }}
        >
          {(addMutation.error as Error).message}
        </Alert>
      )}

      <Form style={{ maxWidth: '600px' }}>
        <FormGroup
          label="Endpoint URL"
          isRequired
          fieldId="gateway-endpoint"
        >
          <TextInput
            id="gateway-endpoint"
            value={endpoint}
            onChange={(_e, val) => setEndpoint(val)}
            placeholder="https://gateway.example.com:443"
            isRequired
          />
          <FormHelperText>
            <HelperText>
              <HelperTextItem>The gRPC endpoint of the gateway (e.g. https://gw.example.com:443)</HelperTextItem>
            </HelperText>
          </FormHelperText>
        </FormGroup>

        <FormGroup
          label="Name"
          fieldId="gateway-name"
        >
          <TextInput
            id="gateway-name"
            value={name}
            onChange={(_e, val) => setName(val)}
            placeholder="my-gateway (optional)"
          />
          <FormHelperText>
            <HelperText>
              <HelperTextItem>Optional display name. Auto-generated from endpoint if empty.</HelperTextItem>
            </HelperText>
          </FormHelperText>
        </FormGroup>

        <FormGroup label="Local" fieldId="gateway-local">
          <Switch
            id="gateway-local"
            label="Local gateway (same machine)"
            isChecked={local}
            onChange={(_e, checked) => setLocal(checked)}
          />
        </FormGroup>

        <ExpandableSection
          toggleText={
            oidcExpanded
              ? 'Hide OIDC Configuration'
              : 'Show OIDC Configuration'
          }
          isExpanded={oidcExpanded}
          onToggle={(_e, expanded) => setOidcExpanded(expanded)}
        >
          <FormGroup label="Issuer URL" fieldId="oidc-issuer">
            <TextInput
              id="oidc-issuer"
              value={issuer}
              onChange={(_e, val) => setIssuer(val)}
              placeholder="https://auth.example.com"
            />
          </FormGroup>

          <FormGroup label="Client ID" fieldId="oidc-client-id">
            <TextInput
              id="oidc-client-id"
              value={clientId}
              onChange={(_e, val) => setClientId(val)}
              placeholder="my-client-id"
            />
          </FormGroup>

          <FormGroup label="Audience" fieldId="oidc-audience">
            <TextInput
              id="oidc-audience"
              value={audience}
              onChange={(_e, val) => setAudience(val)}
              placeholder="https://api.example.com"
            />
          </FormGroup>

          <FormGroup
            label="Scopes"
            fieldId="oidc-scopes"
          >
            <TextInput
              id="oidc-scopes"
              value={scopes}
              onChange={(_e, val) => setScopes(val)}
              placeholder="openid, profile, email"
            />
            <FormHelperText>
              <HelperText>
                <HelperTextItem>Comma-separated list of scopes</HelperTextItem>
              </HelperText>
            </FormHelperText>
          </FormGroup>
        </ExpandableSection>

        <ActionGroup>
          <Button
            variant="primary"
            onClick={() => addMutation.mutate()}
            isDisabled={!isValid || addMutation.isPending}
            isLoading={addMutation.isPending}
          >
            Add Gateway
          </Button>
          <Button variant="link" onClick={() => navigate('/gateways')}>
            Cancel
          </Button>
        </ActionGroup>
      </Form>
    </PageSection>
  );
};
