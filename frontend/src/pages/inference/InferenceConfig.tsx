import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  PageSection,
  Title,
  Card,
  CardBody,

  Button,
  Spinner,
  Alert,
  Form,
  FormGroup,
  TextInput,

  DescriptionList,
  DescriptionListGroup,
  DescriptionListTerm,
  DescriptionListDescription,
  Flex,
  FlexItem,
  Divider,
  Label,
} from '@patternfly/react-core';
import { inferenceApi } from '../../api/client';

export const InferenceConfig: React.FC = () => {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [routeType, setRouteType] = useState('user');
  const [providerName, setProviderName] = useState('');
  const [modelId, setModelId] = useState('');
  const [timeout, setTimeout] = useState('60');

  const { data, isLoading, error } = useQuery({
    queryKey: ['inference'],
    queryFn: () => inferenceApi.get(),
  });

  useEffect(() => {
    if (data) {
      setProviderName(data.provider_name || '');
      setModelId(data.model_id || '');
      setTimeout(String(data.timeout_secs || 60));
      setRouteType(data.route_name || 'user');
    }
  }, [data]);

  const setMutation = useMutation({
    mutationFn: () => {
      return inferenceApi.set({
        provider_name: providerName,
        model_id: modelId,
        route_name: routeType,
        timeout_secs: parseInt(timeout, 10),
        version: data?.version ?? 0,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inference'] });
      setEditing(false);
    },
  });

  if (isLoading) return <PageSection><Spinner /></PageSection>;
  if (error) return <PageSection><Alert variant="danger" title="Failed to load inference config">{String(error)}</Alert></PageSection>;

  const renderConfig = () => (
    <Card>
      <CardBody>
        {data?.provider_name ? (
          <DescriptionList>
            <DescriptionListGroup>
              <DescriptionListTerm>Provider</DescriptionListTerm>
              <DescriptionListDescription>{data.provider_name}</DescriptionListDescription>
            </DescriptionListGroup>
            <DescriptionListGroup>
              <DescriptionListTerm>Model</DescriptionListTerm>
              <DescriptionListDescription><code>{data.model_id || '—'}</code></DescriptionListDescription>
            </DescriptionListGroup>
            <DescriptionListGroup>
              <DescriptionListTerm>Route</DescriptionListTerm>
              <DescriptionListDescription>{data.route_name || 'user'}</DescriptionListDescription>
            </DescriptionListGroup>
            <DescriptionListGroup>
              <DescriptionListTerm>Timeout</DescriptionListTerm>
              <DescriptionListDescription>{data.timeout_secs || 60}s</DescriptionListDescription>
            </DescriptionListGroup>
          </DescriptionList>
        ) : (
          <Label color="grey">Not configured</Label>
        )}
      </CardBody>
    </Card>
  );

  return (
    <PageSection>
      <Flex direction={{ default: 'column' }} spaceItems={{ default: 'spaceItemsMd' }}>
        <FlexItem>
          <Flex justifyContent={{ default: 'justifyContentSpaceBetween' }} alignItems={{ default: 'alignItemsCenter' }}>
            <FlexItem><Title headingLevel="h1">Inference Configuration</Title></FlexItem>
            <FlexItem>
              <Button variant={editing ? 'secondary' : 'primary'} onClick={() => setEditing(!editing)}>
                {editing ? 'Cancel' : 'Edit'}
              </Button>
            </FlexItem>
          </Flex>
        </FlexItem>

        {!editing && (
          <FlexItem>
            {renderConfig()}
          </FlexItem>
        )}

        {editing && (
          <FlexItem>
            <Card>
              <CardBody>
                <Form>
                  <FormGroup label="Route" fieldId="route-type">
                    <TextInput id="route-type" value={routeType} onChange={(_e, v) => setRouteType(v)} />
                  </FormGroup>
                  <FormGroup label="Provider Name" isRequired fieldId="provider-name">
                    <TextInput id="provider-name" value={providerName} onChange={(_e, v) => setProviderName(v)} isRequired />
                  </FormGroup>
                  <FormGroup label="Model ID" isRequired fieldId="model-id">
                    <TextInput id="model-id" value={modelId} onChange={(_e, v) => setModelId(v)} isRequired />
                  </FormGroup>
                  <FormGroup label="Timeout (seconds)" fieldId="timeout">
                    <TextInput id="timeout" type="number" value={timeout} onChange={(_e, v) => setTimeout(v)} />
                  </FormGroup>
                  <Divider />
                  <Button
                    variant="primary"
                    isLoading={setMutation.isPending}
                    isDisabled={!providerName || !modelId}
                    onClick={() => setMutation.mutate()}
                  >
                    Save
                  </Button>
                  {setMutation.isError && (
                    <Alert variant="danger" isInline title="Failed to save">{String(setMutation.error)}</Alert>
                  )}
                </Form>
              </CardBody>
            </Card>
          </FlexItem>
        )}
      </Flex>
    </PageSection>
  );
};

export default InferenceConfig;
