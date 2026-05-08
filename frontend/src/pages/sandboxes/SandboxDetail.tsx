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
  Label,
  PageSection,
  Split,
  SplitItem,
  Tab,
  TabContent,
  TabContentBody,
  TabTitleText,
  Tabs,
  Title,
} from '@patternfly/react-core';
import {
  Table,
  Thead,
  Tr,
  Th,
  Tbody,
  Td,
} from '@patternfly/react-table';
import { sandboxApi, policyApi, settingsApi, draftApi } from '../../api/client';

import { StatusBadge } from '../../components/StatusBadge';
import { ConfirmModal } from '../../components/ConfirmModal';
import { YamlEditor } from '../../components/YamlEditor';
import { LogViewer } from '../logs/LogViewer';
import type { SandboxDetail as SandboxDetailType, SandboxPolicy, EffectiveSetting, PolicyChunk } from '../../api/types';

export const SandboxDetail: React.FC = () => {
  const { name } = useParams<{ name: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState(0);
  const [showDelete, setShowDelete] = useState(false);

  const sandboxQuery = useQuery<SandboxDetailType>({
    queryKey: ['sandbox', name],
    queryFn: () => sandboxApi.get(name!),
    enabled: !!name,
    refetchInterval: 10_000,
  });

  const policyQuery = useQuery<SandboxPolicy>({
    queryKey: ['sandbox-policy', name],
    queryFn: () => policyApi.get(name!),
    enabled: !!name && activeTab === 1,
  });

  const settingsQuery = useQuery<EffectiveSetting[]>({
    queryKey: ['sandbox-settings', name],
    queryFn: () => settingsApi.getSandbox(name!),
    enabled: !!name && activeTab === 2,
  });

  const draftsQuery = useQuery<PolicyChunk[]>({
    queryKey: ['sandbox-drafts', name],
    queryFn: () => draftApi.get(name!),
    enabled: !!name && activeTab === 3,
  });

  const deleteMutation = useMutation({
    mutationFn: () => sandboxApi.delete(name!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sandboxes'] });
      navigate('/sandboxes');
    },
  });

  const sandbox = sandboxQuery.data;

  if (!name) return null;

  return (
    <PageSection className="os-page-section">
      <Breadcrumb className="os-breadcrumb">
        <BreadcrumbItem
          onClick={() => navigate('/sandboxes')}
          component="button"
        >
          Sandboxes
        </BreadcrumbItem>
        <BreadcrumbItem isActive>{name}</BreadcrumbItem>
      </Breadcrumb>

      <Split hasGutter style={{ marginBottom: '1.5rem' }}>
        <SplitItem isFilled>
          <Title headingLevel="h1" size="2xl">
            {name}
            {sandbox && (
              <span style={{ marginLeft: '0.75rem' }}>
                <StatusBadge phase={sandbox.phase || 'UNKNOWN'} />
              </span>
            )}
          </Title>
        </SplitItem>
        <SplitItem>
          <Button
            variant="primary"
            onClick={() => navigate(`/sandboxes/${name}/exec`)}
          >
            Exec
          </Button>
        </SplitItem>
        <SplitItem>
          <Button
            variant="secondary"
            onClick={() => navigate(`/sandboxes/${name}/logs`)}
          >
            Logs
          </Button>
        </SplitItem>
        <SplitItem>
          <Button variant="danger" onClick={() => setShowDelete(true)}>
            Delete
          </Button>
        </SplitItem>
      </Split>

      {sandboxQuery.isError && (
        <Alert variant="danger" title="Failed to load sandbox" isInline />
      )}

      <Tabs
        activeKey={activeTab}
        onSelect={(_e, idx) => setActiveTab(idx as number)}
      >
        <Tab eventKey={0} title={<TabTitleText>Overview</TabTitleText>}>
          <TabContent id="tab-overview">
            <TabContentBody>
              {sandbox && (
                <Card style={{ marginTop: '1rem' }}>
                  <CardBody>
                    <DescriptionList isHorizontal>
                      <DescriptionListGroup>
                        <DescriptionListTerm>Image</DescriptionListTerm>
                        <DescriptionListDescription>
                          <code>{sandbox.spec?.template?.image ?? 'N/A'}</code>
                        </DescriptionListDescription>
                      </DescriptionListGroup>
                      <DescriptionListGroup>
                        <DescriptionListTerm>Phase</DescriptionListTerm>
                        <DescriptionListDescription>
                          <StatusBadge phase={sandbox.phase || 'UNKNOWN'} />
                        </DescriptionListDescription>
                      </DescriptionListGroup>
                      <DescriptionListGroup>
                        <DescriptionListTerm>GPU</DescriptionListTerm>
                        <DescriptionListDescription>
                          {sandbox.spec?.gpu
                            ? sandbox.spec?.gpu_device ?? 'Enabled'
                            : 'Disabled'}
                        </DescriptionListDescription>
                      </DescriptionListGroup>
                      <DescriptionListGroup>
                        <DescriptionListTerm>Providers</DescriptionListTerm>
                        <DescriptionListDescription>
                          {sandbox.spec?.providers?.join(', ') || 'None'}
                        </DescriptionListDescription>
                      </DescriptionListGroup>
                      <DescriptionListGroup>
                        <DescriptionListTerm>Created</DescriptionListTerm>
                        <DescriptionListDescription>
                          {new Date(sandbox.metadata.created_at_ms).toLocaleString()}
                        </DescriptionListDescription>
                      </DescriptionListGroup>
                      <DescriptionListGroup>
                        <DescriptionListTerm>Policy Version</DescriptionListTerm>
                        <DescriptionListDescription>
                          {sandbox.current_policy_version}
                        </DescriptionListDescription>
                      </DescriptionListGroup>
                      <DescriptionListGroup>
                        <DescriptionListTerm>Agent Pod</DescriptionListTerm>
                        <DescriptionListDescription>
                          {sandbox.status?.agent_pod || 'N/A'}
                        </DescriptionListDescription>
                      </DescriptionListGroup>
                    </DescriptionList>

                    {(sandbox.status?.conditions?.length ?? 0) > 0 && (
                      <>
                        <Title
                          headingLevel="h3"
                          size="md"
                          style={{ marginTop: '1.5rem', marginBottom: '0.5rem' }}
                        >
                          Conditions
                        </Title>
                        <Table aria-label="Conditions" variant="compact">
                          <Thead>
                            <Tr>
                              <Th>Type</Th>
                              <Th>Status</Th>
                              <Th>Reason</Th>
                              <Th>Message</Th>
                            </Tr>
                          </Thead>
                          <Tbody>
                            {sandbox.status!.conditions.map((cond, i) => (
                              <Tr key={i}>
                                <Td>{cond.condition_type}</Td>
                                <Td>
                                  <Label
                                    color={
                                      cond.status === 'True'
                                        ? 'green'
                                        : cond.status === 'False'
                                          ? 'red'
                                          : 'grey'
                                    }
                                    isCompact
                                  >
                                    {cond.status}
                                  </Label>
                                </Td>
                                <Td>{cond.reason ?? '-'}</Td>
                                <Td>{cond.message ?? '-'}</Td>
                              </Tr>
                            ))}
                          </Tbody>
                        </Table>
                      </>
                    )}
                  </CardBody>
                </Card>
              )}
            </TabContentBody>
          </TabContent>
        </Tab>

        <Tab eventKey={1} title={<TabTitleText>Policy</TabTitleText>}>
          <TabContent id="tab-policy">
            <TabContentBody>
              <div style={{ marginTop: '1rem' }}>
                {policyQuery.data && (
                  <>
                    <Split hasGutter style={{ marginBottom: '1rem' }}>
                      <SplitItem>
                        <Label color="blue" isCompact>
                          v{policyQuery.data.version}
                        </Label>
                      </SplitItem>
                      <SplitItem>
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() =>
                            navigate(`/sandboxes/${name}/policy/edit`)
                          }
                        >
                          Edit Policy
                        </Button>
                      </SplitItem>
                    </Split>
                    <YamlEditor
                      value={policyQuery.data.yaml}
                      readOnly
                      height="400px"
                    />
                  </>
                )}
              </div>
            </TabContentBody>
          </TabContent>
        </Tab>

        <Tab eventKey={2} title={<TabTitleText>Settings</TabTitleText>}>
          <TabContent id="tab-settings">
            <TabContentBody>
              <div style={{ marginTop: '1rem' }}>
                <Table aria-label="Settings" variant="compact">
                  <Thead>
                    <Tr>
                      <Th>Key</Th>
                      <Th>Value</Th>
                      <Th>Scope</Th>
                      <Th>Actions</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {(settingsQuery.data ?? []).map((s) => (
                      <Tr key={s.key}>
                        <Td>{s.key}</Td>
                        <Td>
                          <code>{s.value}</code>
                        </Td>
                        <Td>
                          <Label
                            color={
                              s.scope === 'sandbox'
                                ? 'blue'
                                : s.scope === 'global'
                                  ? 'purple'
                                  : 'grey'
                            }
                            isCompact
                          >
                            {s.scope}
                          </Label>
                        </Td>
                        <Td>
                          <Button
                            variant="link"
                            size="sm"
                            onClick={() =>
                              navigate(`/sandboxes/${name}/settings`)
                            }
                          >
                            Edit
                          </Button>
                        </Td>
                      </Tr>
                    ))}
                  </Tbody>
                </Table>
              </div>
            </TabContentBody>
          </TabContent>
        </Tab>

        <Tab eventKey={3} title={<TabTitleText>Drafts</TabTitleText>}>
          <TabContent id="tab-drafts">
            <TabContentBody>
              <div style={{ marginTop: '1rem' }}>
                {(draftsQuery.data ?? []).length > 0 ? (
                  <>
                    <p style={{ marginBottom: '1rem' }}>
                      {draftsQuery.data!.filter((d) => d.status === 'pending').length}{' '}
                      pending draft(s)
                    </p>
                    <Button
                      variant="primary"
                      onClick={() => navigate(`/sandboxes/${name}/drafts`)}
                    >
                      Review Drafts
                    </Button>
                  </>
                ) : (
                  <p>No pending drafts.</p>
                )}
              </div>
            </TabContentBody>
          </TabContent>
        </Tab>

        <Tab eventKey={4} title={<TabTitleText>Logs</TabTitleText>}>
          <TabContent id="tab-logs">
            <TabContentBody>
              <div style={{ marginTop: '1rem' }}>
                <LogViewer />
              </div>
            </TabContentBody>
          </TabContent>
        </Tab>
      </Tabs>

      <ConfirmModal
        isOpen={showDelete}
        title="Delete Sandbox"
        message={`Are you sure you want to delete sandbox "${name}"? This action cannot be undone.`}
        variant="danger"
        confirmText="Delete"
        typeToConfirm={name}
        onConfirm={() => deleteMutation.mutate()}
        onCancel={() => setShowDelete(false)}
      />
    </PageSection>
  );
};
