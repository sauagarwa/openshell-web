import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Button,
  Card,
  CardBody,
  CardTitle,
  DescriptionList,
  DescriptionListDescription,
  DescriptionListGroup,
  DescriptionListTerm,
  Gallery,
  GalleryItem,
  Label,
  PageSection,
  Split,
  SplitItem,
  Title,
  Flex,
  FlexItem,
} from '@patternfly/react-core';
import {
  CheckCircleIcon,
  CubesIcon,
  ExclamationCircleIcon,
  PlusCircleIcon,
  ListIcon,
  ServerIcon,
  RocketIcon,
} from '@patternfly/react-icons';
import { gatewayApi, sandboxApi, providerApi, inferenceApi } from '../api/client';
import { StatusBadge } from '../components/StatusBadge';
import type { Sandbox, SandboxPhase, GatewayStatus, InferenceConfig as InferenceConfigType } from '../api/types';

export const Dashboard: React.FC = () => {
  const navigate = useNavigate();

  const gatewayQuery = useQuery<GatewayStatus>({
    queryKey: ['gateway-status'],
    queryFn: gatewayApi.status,
    refetchInterval: 30_000,
  });

  const sandboxQuery = useQuery<Sandbox[]>({
    queryKey: ['sandboxes'],
    queryFn: sandboxApi.list,
    refetchInterval: 15_000,
  });

  const providerQuery = useQuery({
    queryKey: ['providers'],
    queryFn: providerApi.list,
  });

  const inferenceQuery = useQuery<InferenceConfigType>({
    queryKey: ['inference'],
    queryFn: inferenceApi.get,
  });

  const sandboxes = sandboxQuery.data ?? [];
  const phaseCounts = sandboxes.reduce(
    (acc, sb) => {
      const phase = sb.phase || 'UNKNOWN';
      acc[phase] = (acc[phase] ?? 0) + 1;
      return acc;
    },
    {} as Record<string, number>,
  );

  const recentSandboxes = [...sandboxes]
    .sort(
      (a, b) =>
        (b.metadata?.created_at_ms ?? 0) - (a.metadata?.created_at_ms ?? 0),
    )
    .slice(0, 5);

  return (
    <PageSection className="os-dashboard-gallery">
      <Title headingLevel="h1" size="2xl" style={{ marginBottom: '1.5rem' }}>
        Dashboard
      </Title>

      <Gallery hasGutter minWidths={{ default: '300px' }}>
        {/* Gateway Status */}
        <GalleryItem>
          <Card>
            <CardTitle>
              {gatewayQuery.data?.status === 'HEALTHY' ? (
                <CheckCircleIcon color="#3e8635" />
              ) : (
                <ExclamationCircleIcon color="#ef4444" />
              )}
              <span style={{ marginLeft: '0.5rem' }}>Gateway Status</span>
            </CardTitle>
            <CardBody>
              {gatewayQuery.isLoading ? (
                <p>Loading...</p>
              ) : gatewayQuery.isError ? (
                <p>Failed to connect</p>
              ) : (
                <DescriptionList isHorizontal isCompact>
                  <DescriptionListGroup>
                    <DescriptionListTerm>Health</DescriptionListTerm>
                    <DescriptionListDescription>
                      <Label color={gatewayQuery.data?.status === 'HEALTHY' ? 'green' : 'red'}>
                        {gatewayQuery.data?.status ?? 'Unknown'}
                      </Label>
                    </DescriptionListDescription>
                  </DescriptionListGroup>
                  <DescriptionListGroup>
                    <DescriptionListTerm>Version</DescriptionListTerm>
                    <DescriptionListDescription>
                      {gatewayQuery.data?.version ?? 'N/A'}
                    </DescriptionListDescription>
                  </DescriptionListGroup>
                </DescriptionList>
              )}
            </CardBody>
          </Card>
        </GalleryItem>

        {/* Sandboxes */}
        <GalleryItem>
          <Card>
            <CardTitle>
              <CubesIcon />
              <span style={{ marginLeft: '0.5rem' }}>Sandboxes</span>
            </CardTitle>
            <CardBody>
              {sandboxQuery.isLoading ? (
                <p>Loading...</p>
              ) : (
                <Flex direction={{ default: 'column' }} spaceItems={{ default: 'spaceItemsSm' }}>
                  <FlexItem>
                    <strong>{sandboxes.length}</strong> total
                  </FlexItem>
                  {Object.entries(phaseCounts).map(([phase, count]) => (
                    <FlexItem key={phase}>
                      <StatusBadge phase={phase as SandboxPhase} isCompact />{' '}
                      {count}
                    </FlexItem>
                  ))}
                </Flex>
              )}
            </CardBody>
          </Card>
        </GalleryItem>

        {/* Providers */}
        <GalleryItem>
          <Card>
            <CardTitle>
              <ServerIcon />
              <span style={{ marginLeft: '0.5rem' }}>Providers</span>
            </CardTitle>
            <CardBody>
              {providerQuery.isLoading ? (
                <p>Loading...</p>
              ) : (
                <p>
                  <strong>{providerQuery.data?.length ?? 0}</strong> configured
                </p>
              )}
            </CardBody>
          </Card>
        </GalleryItem>

        {/* Inference */}
        <GalleryItem>
          <Card>
            <CardTitle>
              <RocketIcon />
              <span style={{ marginLeft: '0.5rem' }}>Inference</span>
            </CardTitle>
            <CardBody>
              {inferenceQuery.isLoading ? (
                <p>Loading...</p>
              ) : inferenceQuery.isError ? (
                <p>Not configured</p>
              ) : (
                <DescriptionList isHorizontal isCompact>
                  <DescriptionListGroup>
                    <DescriptionListTerm>Provider</DescriptionListTerm>
                    <DescriptionListDescription>
                      {inferenceQuery.data?.provider_name ?? 'N/A'}
                    </DescriptionListDescription>
                  </DescriptionListGroup>
                  <DescriptionListGroup>
                    <DescriptionListTerm>Model</DescriptionListTerm>
                    <DescriptionListDescription>
                      {inferenceQuery.data?.model_id ?? 'N/A'}
                    </DescriptionListDescription>
                  </DescriptionListGroup>
                </DescriptionList>
              )}
            </CardBody>
          </Card>
        </GalleryItem>
      </Gallery>

      {/* Quick Actions */}
      <Title
        headingLevel="h2"
        size="xl"
        style={{ marginTop: '2rem', marginBottom: '1rem' }}
      >
        Quick Actions
      </Title>
      <Split hasGutter>
        <SplitItem>
          <Button
            variant="primary"
            icon={<PlusCircleIcon />}
            onClick={() => navigate('/sandboxes/create')}
          >
            Create Sandbox
          </Button>
        </SplitItem>
        <SplitItem>
          <Button
            variant="secondary"
            icon={<ListIcon />}
            onClick={() => navigate('/logs')}
          >
            View Logs
          </Button>
        </SplitItem>
        <SplitItem>
          <Button
            variant="secondary"
            icon={<ServerIcon />}
            onClick={() => navigate('/providers/create')}
          >
            Add Provider
          </Button>
        </SplitItem>
      </Split>

      {/* Recent Sandboxes */}
      {recentSandboxes.length > 0 && (
        <>
          <Title
            headingLevel="h2"
            size="xl"
            style={{ marginTop: '2rem', marginBottom: '1rem' }}
          >
            Recent Sandboxes
          </Title>
          {recentSandboxes.map((sb) => (
            <Card
              key={sb.metadata.name}
              isClickable
              isSelectable
              onClick={() => navigate(`/sandboxes/${sb.metadata.name}`)}
              style={{ marginBottom: '0.5rem' }}
            >
              <CardBody>
                <Split hasGutter>
                  <SplitItem isFilled>
                    <strong>{sb.metadata.name}</strong>
                  </SplitItem>
                  <SplitItem>
                    <StatusBadge phase={sb.phase || 'UNKNOWN'} isCompact />
                  </SplitItem>
                  <SplitItem>
                    <span style={{ color: '#aaa', fontSize: '0.85rem' }}>
                      {new Date(sb.metadata.created_at_ms).toLocaleString()}
                    </span>
                  </SplitItem>
                </Split>
              </CardBody>
            </Card>
          ))}
        </>
      )}
    </PageSection>
  );
};
