import React, { useState } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Alert,
  Breadcrumb,
  BreadcrumbItem,
  Label,
  PageSection,
  Spinner,
  Title,
} from '@patternfly/react-core';
import {
  Table,
  Thead,
  Tr,
  Th,
  Tbody,
  Td,
  ExpandableRowContent,
} from '@patternfly/react-table';
import { policyApi, globalPolicyApi } from '../../api/client';
import { YamlEditor } from '../../components/YamlEditor';
import type { PolicyRevision, PolicyRevisionStatus } from '../../api/types';

const STATUS_COLOR: Record<
  PolicyRevisionStatus,
  'blue' | 'green' | 'red' | 'orange'
> = {
  Pending: 'blue',
  Loaded: 'green',
  Failed: 'red',
  Superseded: 'orange',
};

export const PolicyHistory: React.FC = () => {
  const { name } = useParams<{ name: string }>();
  const navigate = useNavigate();
  const location = useLocation();

  const isGlobal = location.pathname.startsWith('/policies/global');
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());

  const {
    data: revisions = [],
    isLoading,
    isError,
    error,
  } = useQuery<PolicyRevision[]>({
    queryKey: isGlobal
      ? ['policy-history', 'global']
      : ['policy-history', name],
    queryFn: () =>
      isGlobal ? globalPolicyApi.history() : policyApi.history(name!),
    enabled: isGlobal || !!name,
  });

  const toggleRow = (version: string) => {
    setExpandedRows((prev) => {
      const next = new Set(prev);
      if (next.has(version)) {
        next.delete(version);
      } else {
        next.add(version);
      }
      return next;
    });
  };

  if (isLoading) {
    return (
      <PageSection className="os-page-section">
        <Spinner aria-label="Loading policy history" />
      </PageSection>
    );
  }

  if (isError) {
    return (
      <PageSection className="os-page-section">
        <Alert
          variant="danger"
          title="Failed to load policy history"
          isInline
        >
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
            <BreadcrumbItem isActive>History</BreadcrumbItem>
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
            <BreadcrumbItem isActive>History</BreadcrumbItem>
          </>
        )}
      </Breadcrumb>

      <Title
        headingLevel="h1"
        size="2xl"
        style={{ marginBottom: '1rem' }}
      >
        Policy History
      </Title>

      {revisions.length === 0 ? (
        <p>No policy revisions found.</p>
      ) : (
        <Table aria-label="Policy history" variant="compact">
          <Thead>
            <Tr>
              <Th screenReaderText="Expand" />
              <Th>Version</Th>
              <Th>Status</Th>
              <Th>Hash</Th>
              <Th>Created At</Th>
              <Th>Loaded At</Th>
            </Tr>
          </Thead>
          <Tbody>
            {revisions.map((rev, rowIndex) => {
              const isExpanded = expandedRows.has(rev.version);
              return (
                <React.Fragment key={rev.version}>
                  <Tr>
                    <Td
                      expand={{
                        rowIndex,
                        isExpanded,
                        onToggle: () => toggleRow(rev.version),
                      }}
                    />
                    <Td dataLabel="Version">{rev.version}</Td>
                    <Td dataLabel="Status">
                      <Label
                        color={STATUS_COLOR[rev.status] ?? 'grey'}
                        isCompact
                      >
                        {rev.status}
                      </Label>
                    </Td>
                    <Td dataLabel="Hash">
                      <code style={{ fontSize: '0.85rem' }}>
                        {rev.hash.substring(0, 12)}
                      </code>
                    </Td>
                    <Td dataLabel="Created At">
                      {new Date(rev.createdAt).toLocaleString()}
                    </Td>
                    <Td dataLabel="Loaded At">
                      {rev.loadedAt
                        ? new Date(rev.loadedAt).toLocaleString()
                        : '-'}
                    </Td>
                  </Tr>
                  {isExpanded && (
                    <Tr isExpanded>
                      <Td colSpan={6}>
                        <ExpandableRowContent>
                          {rev.error && (
                            <Alert
                              variant="danger"
                              title="Load Error"
                              isInline
                              style={{ marginBottom: '1rem' }}
                            >
                              {rev.error}
                            </Alert>
                          )}
                          <YamlEditor
                            value={rev.yaml}
                            readOnly
                            height="300px"
                          />
                        </ExpandableRowContent>
                      </Td>
                    </Tr>
                  )}
                </React.Fragment>
              );
            })}
          </Tbody>
        </Table>
      )}
    </PageSection>
  );
};
