import React, { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  PageSection,
  Title,
  Button,
  Toolbar,
  ToolbarContent,
  ToolbarItem,
  Card,
  CardBody,
  Spinner,
  Alert,
  Progress,
  ProgressMeasureLocation,
  Flex,
  FlexItem,
  Label,
  Modal,
  ModalVariant,
  TextInput,
  EmptyState,
  EmptyStateBody,
  Divider,
  Text,
  TextContent,
  TextVariants,
} from '@patternfly/react-core';
import {
  CheckCircleIcon,
  TimesCircleIcon,
} from '@patternfly/react-icons';
import { draftApi } from '../../api/client';
import type { PolicyChunk } from '../../api/types';
import { ConfirmModal } from '../../components/ConfirmModal';

export const DraftReview: React.FC = () => {
  const { name } = useParams<{ name: string }>();
  const queryClient = useQueryClient();
  const [rejectChunkId, setRejectChunkId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [confirmApproveAll, setConfirmApproveAll] = useState(false);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const { data, isLoading, error } = useQuery({
    queryKey: ['drafts', name],
    queryFn: () => draftApi.get(name!),
    enabled: !!name,
    refetchInterval: 5000,
  });

  const approveMutation = useMutation({
    mutationFn: (chunkId: string) => draftApi.approve(name!, chunkId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['drafts', name] }),
  });

  const rejectMutation = useMutation({
    mutationFn: ({ chunkId }: { chunkId: string; reason: string }) =>
      draftApi.reject(name!, chunkId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['drafts', name] });
      setRejectChunkId(null);
      setRejectReason('');
    },
  });

  const approveAllMutation = useMutation({
    mutationFn: () => draftApi.approveAll(name!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['drafts', name] });
      setConfirmApproveAll(false);
    },
  });

  const clearMutation = useMutation({
    mutationFn: () => draftApi.clear(name!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['drafts', name] });
      setConfirmClearAll(false);
    },
  });

  if (isLoading) return <PageSection><Spinner /></PageSection>;
  if (error) return <PageSection><Alert variant="danger" title="Failed to load drafts">{String(error)}</Alert></PageSection>;

  const chunks: PolicyChunk[] = data || [];
  const pendingChunks = chunks.filter((c) => c.status === 'pending');

  const statusColor = (status: string) => {
    switch (status) {
      case 'approved': return 'green';
      case 'rejected': return 'red';
      default: return 'blue';
    }
  };

  return (
    <PageSection>
      <Flex direction={{ default: 'column' }} spaceItems={{ default: 'spaceItemsMd' }}>
        <FlexItem>
          <Title headingLevel="h1">Draft Policy Review — {name}</Title>
        </FlexItem>

        <FlexItem>
          <Toolbar>
            <ToolbarContent>
              <ToolbarItem>
                <Button
                  variant="primary"
                  isDisabled={pendingChunks.length === 0}
                  onClick={() => setConfirmApproveAll(true)}
                >
                  Approve All ({pendingChunks.length})
                </Button>
              </ToolbarItem>
              <ToolbarItem>
                <Button
                  variant="danger"
                  isDisabled={pendingChunks.length === 0}
                  onClick={() => setConfirmClearAll(true)}
                >
                  Clear All
                </Button>
              </ToolbarItem>
            </ToolbarContent>
          </Toolbar>
        </FlexItem>

        {chunks.length === 0 ? (
          <EmptyState>
            <EmptyStateBody>No draft policy recommendations yet. Denials will be analyzed automatically.</EmptyStateBody>
          </EmptyState>
        ) : (
          chunks.map((chunk) => (
            <FlexItem key={chunk.id}>
              <Card>
                <CardBody>
                  <Flex direction={{ default: 'column' }} spaceItems={{ default: 'spaceItemsSm' }}>
                    <Flex justifyContent={{ default: 'justifyContentSpaceBetween' }}>
                      <FlexItem>
                        <TextContent>
                          <Text component={TextVariants.h3}>{chunk.rule_name}</Text>
                        </TextContent>
                      </FlexItem>
                      <FlexItem>
                        <Label color={statusColor(chunk.status)}>{chunk.status}</Label>
                      </FlexItem>
                    </Flex>

                    <FlexItem>
                      <TextContent>
                        <Text component={TextVariants.small}>
                          Binary: <code>{chunk.binary || 'N/A'}</code> | Hits: {chunk.hit_count || 0}
                        </Text>
                      </TextContent>
                    </FlexItem>

                    {chunk.rationale && (
                      <FlexItem>
                        <TextContent>
                          <Text>{chunk.rationale}</Text>
                        </TextContent>
                      </FlexItem>
                    )}

                    {chunk.security_notes && (
                      <FlexItem>
                        <Alert variant="warning" isInline isPlain title="Security Notes">
                          {chunk.security_notes}
                        </Alert>
                      </FlexItem>
                    )}

                    {chunk.confidence > 0 && (
                      <FlexItem>
                        <Progress
                          value={chunk.confidence * 100}
                          title="Confidence"
                          measureLocation={ProgressMeasureLocation.outside}
                        />
                      </FlexItem>
                    )}

                    <Divider />

                    {chunk.status === 'pending' && (
                      <Flex spaceItems={{ default: 'spaceItemsSm' }}>
                        <FlexItem>
                          <Button
                            variant="primary"
                            icon={<CheckCircleIcon />}
                            isLoading={approveMutation.isPending}
                            onClick={() => approveMutation.mutate(chunk.id)}
                          >
                            Approve
                          </Button>
                        </FlexItem>
                        <FlexItem>
                          <Button
                            variant="danger"
                            icon={<TimesCircleIcon />}
                            onClick={() => setRejectChunkId(chunk.id)}
                          >
                            Reject
                          </Button>
                        </FlexItem>
                      </Flex>
                    )}
                  </Flex>
                </CardBody>
              </Card>
            </FlexItem>
          ))
        )}
      </Flex>

      {/* Reject Modal */}
      <Modal
        variant={ModalVariant.small}
        isOpen={rejectChunkId !== null}
        onClose={() => { setRejectChunkId(null); setRejectReason(''); }}
        title="Reject Draft Chunk"
        actions={[
          <Button
            key="reject"
            variant="danger"
            isLoading={rejectMutation.isPending}
            onClick={() => rejectMutation.mutate({ chunkId: rejectChunkId!, reason: rejectReason })}
          >
            Reject
          </Button>,
          <Button key="cancel" variant="link" onClick={() => { setRejectChunkId(null); setRejectReason(''); }}>
            Cancel
          </Button>,
        ]}
      >
        <TextInput
          value={rejectReason}
          onChange={(_e, val) => setRejectReason(val)}
          placeholder="Optional reason for rejection..."
        />
      </Modal>

      <ConfirmModal
        title="Approve All Drafts"
        message={`Approve all ${pendingChunks.length} pending draft chunks? This will merge them into the active policy.`}
        isOpen={confirmApproveAll}
        onConfirm={() => approveAllMutation.mutate()}
        onCancel={() => setConfirmApproveAll(false)}
        variant="warning"
      />

      <ConfirmModal
        title="Clear All Drafts"
        message="Clear all pending draft chunks? This cannot be undone."
        isOpen={confirmClearAll}
        onConfirm={() => clearMutation.mutate()}
        onCancel={() => setConfirmClearAll(false)}
        variant="danger"
      />
    </PageSection>
  );
};

export default DraftReview;
