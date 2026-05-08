import React from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Alert,
  Breadcrumb,
  BreadcrumbItem,
  Button,
  Card,
  CardBody,
  Flex,
  FlexItem,
  Label,
  LabelGroup,
  PageSection,
  Spinner,
  Split,
  SplitItem,
  Title,
} from '@patternfly/react-core';
import { policyApi, globalPolicyApi } from '../../api/client';
import { YamlEditor } from '../../components/YamlEditor';
import type { SandboxPolicy } from '../../api/types';

export const PolicyView: React.FC = () => {
  const { name } = useParams<{ name: string }>();
  const navigate = useNavigate();
  const location = useLocation();

  const isGlobal = location.pathname.startsWith('/policies/global');
  const scope = isGlobal ? 'global' : 'sandbox';

  const {
    data: policy,
    isLoading,
    isError,
    error,
  } = useQuery<SandboxPolicy>({
    queryKey: isGlobal ? ['policy', 'global'] : ['policy', name],
    queryFn: () =>
      isGlobal ? globalPolicyApi.get() : policyApi.get(name!),
    enabled: isGlobal || !!name,
  });

  const basePath = isGlobal
    ? '/policies/global'
    : `/sandboxes/${name}/policy`;

  if (isLoading) {
    return (
      <PageSection className="os-page-section">
        <Spinner aria-label="Loading policy" />
      </PageSection>
    );
  }

  if (isError) {
    return (
      <PageSection className="os-page-section">
        <Alert variant="danger" title="Failed to load policy" isInline>
          {(error as Error).message}
        </Alert>
      </PageSection>
    );
  }

  return (
    <PageSection className="os-page-section">
      <Breadcrumb className="os-breadcrumb">
        {isGlobal ? (
          <BreadcrumbItem
            onClick={() => navigate('/policies/global')}
            component="button"
          >
            Global Policy
          </BreadcrumbItem>
        ) : (
          <>
            <BreadcrumbItem
              onClick={() => navigate('/sandboxes')}
              component="button"
            >
              Sandboxes
            </BreadcrumbItem>
            <BreadcrumbItem
              onClick={() => navigate(`/sandboxes/${name}`)}
              component="button"
            >
              {name}
            </BreadcrumbItem>
            <BreadcrumbItem isActive>Policy</BreadcrumbItem>
          </>
        )}
      </Breadcrumb>

      <Split hasGutter style={{ marginBottom: '1.5rem' }}>
        <SplitItem isFilled>
          <Title headingLevel="h1" size="2xl">
            {isGlobal ? 'Global Policy' : `Policy: ${name}`}
          </Title>
        </SplitItem>
        <SplitItem>
          <Button
            variant="primary"
            onClick={() => navigate(`${basePath}/edit`)}
          >
            Edit Policy
          </Button>
        </SplitItem>
        <SplitItem>
          <Button
            variant="secondary"
            onClick={() => navigate(`${basePath}/history`)}
          >
            View History
          </Button>
        </SplitItem>
        {scope === 'sandbox' && (
          <SplitItem>
            <Button
              variant="secondary"
              onClick={() => navigate(`/sandboxes/${name}/drafts`)}
            >
              View Drafts
            </Button>
          </SplitItem>
        )}
      </Split>

      {policy && (
        <>
          <Flex
            spaceItems={{ default: 'spaceItemsMd' }}
            style={{ marginBottom: '1rem' }}
          >
            <FlexItem>
              <LabelGroup>
                <Label color="blue" isCompact>
                  Version: {policy.version}
                </Label>
                {policy.hash && (
                  <Label color="grey" isCompact>
                    Hash: {policy.hash.substring(0, 12)}
                  </Label>
                )}
                <Label color="green" isCompact>
                  Scope: {scope}
                </Label>
              </LabelGroup>
            </FlexItem>
          </Flex>

          <Card>
            <CardBody>
              <YamlEditor
                value={policy.yaml}
                readOnly
                height="500px"
              />
            </CardBody>
          </Card>
        </>
      )}
    </PageSection>
  );
};
