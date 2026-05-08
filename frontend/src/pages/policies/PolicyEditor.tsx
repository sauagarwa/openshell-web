import React, { useState } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Button,
  Breadcrumb,
  BreadcrumbItem,
  Card,
  CardBody,
  PageSection,
  Spinner,
  Split,
  SplitItem,
  Tab,
  Tabs,
  TabTitleText,
  Title,
} from '@patternfly/react-core';
import { policyApi, globalPolicyApi } from '../../api/client';
import { YamlEditor } from '../../components/YamlEditor';
import { PolicyRuleEditor } from '../../components/PolicyRuleEditor';
import type { SandboxPolicy } from '../../api/types';

export const PolicyEditor: React.FC = () => {
  const { name } = useParams<{ name: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  const isGlobal = location.pathname.startsWith('/policies/global');
  const basePath = isGlobal
    ? '/policies/global'
    : `/sandboxes/${name}/policy`;

  const [activeTab, setActiveTab] = useState<string | number>('full');
  const [yamlValue, setYamlValue] = useState('');
  const [yamlError, setYamlError] = useState<string | null>(null);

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

  // Set initial YAML value when policy loads
  React.useEffect(() => {
    if (policy?.yaml && !yamlValue) {
      setYamlValue(policy.yaml);
    }
  }, [policy, yamlValue]);

  const saveMutation = useMutation({
    mutationFn: (yaml: string) =>
      isGlobal
        ? globalPolicyApi.set(yaml)
        : policyApi.set(name!, yaml),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: isGlobal ? ['policy', 'global'] : ['policy', name],
      });
      setYamlError(null);
      navigate(basePath);
    },
    onError: (err: Error) => {
      setYamlError(err.message);
    },
  });

  const updateMutation = useMutation({
    mutationFn: (ops: Record<string, unknown>) =>
      isGlobal
        ? globalPolicyApi.set(JSON.stringify(ops))
        : policyApi.update(name!, ops),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: isGlobal ? ['policy', 'global'] : ['policy', name],
      });
      navigate(basePath);
    },
  });

  const handleSave = () => {
    if (!yamlValue.trim()) {
      setYamlError('Policy YAML cannot be empty.');
      return;
    }
    setYamlError(null);
    saveMutation.mutate(yamlValue);
  };

  const handleApplyIncremental = (ops: Record<string, unknown>) => {
    updateMutation.mutate(ops);
  };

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
          <>
            <BreadcrumbItem
              onClick={() => navigate('/policies/global')}
              component="button"
            >
              Global Policy
            </BreadcrumbItem>
            <BreadcrumbItem isActive>Edit</BreadcrumbItem>
          </>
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
            <BreadcrumbItem
              onClick={() => navigate(`/sandboxes/${name}/policy`)}
              component="button"
            >
              Policy
            </BreadcrumbItem>
            <BreadcrumbItem isActive>Edit</BreadcrumbItem>
          </>
        )}
      </Breadcrumb>

      <Split hasGutter style={{ marginBottom: '1.5rem' }}>
        <SplitItem isFilled>
          <Title headingLevel="h1" size="2xl">
            Edit Policy
          </Title>
        </SplitItem>
        <SplitItem>
          <Button variant="link" onClick={() => navigate(basePath)}>
            Cancel
          </Button>
        </SplitItem>
      </Split>

      {(yamlError || saveMutation.isError || updateMutation.isError) && (
        <Alert
          variant="danger"
          title="Error"
          isInline
          style={{ marginBottom: '1rem' }}
        >
          {yamlError ??
            (saveMutation.error as Error)?.message ??
            (updateMutation.error as Error)?.message}
        </Alert>
      )}

      <Tabs
        activeKey={activeTab}
        onSelect={(_e, key) => setActiveTab(key)}
        style={{ marginBottom: '1rem' }}
      >
        <Tab
          eventKey="full"
          title={<TabTitleText>Full Replace</TabTitleText>}
        >
          <Card>
            <CardBody>
              <YamlEditor
                value={yamlValue}
                onChange={setYamlValue}
                height="500px"
              />
              <div style={{ marginTop: '1rem' }}>
                <Button
                  variant="primary"
                  onClick={handleSave}
                  isLoading={saveMutation.isPending}
                  isDisabled={saveMutation.isPending}
                >
                  Save Policy
                </Button>
              </div>
            </CardBody>
          </Card>
        </Tab>

        <Tab
          eventKey="incremental"
          title={<TabTitleText>Incremental Update</TabTitleText>}
        >
          <Card>
            <CardBody>
              <PolicyRuleEditor
                onApply={handleApplyIncremental}
                isLoading={updateMutation.isPending}
                existingEndpoints={
                  policy?.rules?.flatMap((r) =>
                    r.endpoints.map((ep) => ({
                      host: ep.host,
                      port: ep.port,
                    })),
                  ) ?? []
                }
              />
            </CardBody>
          </Card>
        </Tab>
      </Tabs>
    </PageSection>
  );
};
