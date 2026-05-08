import React, { useState } from 'react';
import { useParams, useLocation } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  PageSection,
  Title,
  Button,
  Toolbar,
  ToolbarContent,
  ToolbarItem,
  Spinner,
  Alert,
  Modal,
  ModalVariant,
  TextInput,
  EmptyState,
  EmptyStateBody,
  Label,
  FormGroup,
  Form,
  FormSelect,
  FormSelectOption,
} from '@patternfly/react-core';
import { Table, Thead, Tr, Th, Tbody, Td, ActionsColumn } from '@patternfly/react-table';
import { settingsApi } from '../../api/client';
import { ConfirmModal } from '../../components/ConfirmModal';
import type { EffectiveSetting } from '../../api/types';

export const Settings: React.FC = () => {
  const { name } = useParams<{ name: string }>();
  const location = useLocation();
  const isGlobal = location.pathname.includes('/settings/global');
  const queryClient = useQueryClient();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editKey, setEditKey] = useState('');
  const [editValue, setEditValue] = useState('');
  const [editType, setEditType] = useState('string');
  const [deleteKey, setDeleteKey] = useState<string | null>(null);

  const queryKey = isGlobal ? ['settings', 'global'] : ['settings', 'sandbox', name];
  const { data, isLoading, error } = useQuery({
    queryKey,
    queryFn: () => isGlobal ? settingsApi.getGlobal() : settingsApi.getSandbox(name!),
    enabled: isGlobal || !!name,
  });

  const setMutation = useMutation({
    mutationFn: ({ key, value }: { key: string; value: string }) =>
      isGlobal
        ? settingsApi.setGlobal(key, value)
        : settingsApi.setSandbox(name!, key, value),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      closeModal();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (key: string) =>
      isGlobal ? settingsApi.deleteGlobal(key) : settingsApi.deleteSandbox(name!, key),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      setDeleteKey(null);
    },
  });

  const settings: EffectiveSetting[] = data || [];

  const openModal = (key = '', value = '') => {
    setEditKey(key);
    setEditValue(value);
    setEditType('string');
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditKey('');
    setEditValue('');
  };

  if (isLoading) return <PageSection><Spinner /></PageSection>;
  if (error) return <PageSection><Alert variant="danger" title="Failed to load settings">{String(error)}</Alert></PageSection>;

  return (
    <PageSection>
      <Title headingLevel="h1">
        {isGlobal ? 'Global Settings' : `Settings — ${name}`}
      </Title>

      <Toolbar>
        <ToolbarContent>
          <ToolbarItem>
            <Button variant="primary" onClick={() => openModal()}>Set Setting</Button>
          </ToolbarItem>
        </ToolbarContent>
      </Toolbar>

      {settings.length === 0 ? (
        <EmptyState>
          <EmptyStateBody>No settings configured.</EmptyStateBody>
        </EmptyState>
      ) : (
        <Table aria-label="Settings table">
          <Thead>
            <Tr>
              <Th>Key</Th>
              <Th>Value</Th>
              <Th>Scope</Th>
              <Th>Actions</Th>
            </Tr>
          </Thead>
          <Tbody>
            {settings.map((s) => (
              <Tr key={s.key}>
                <Td><code>{s.key}</code></Td>
                <Td>{s.value}</Td>
                <Td><Label color={s.scope === 'global' ? 'purple' : 'blue'}>{s.scope}</Label></Td>
                <Td>
                  <ActionsColumn
                    items={[
                      { title: 'Edit', onClick: () => openModal(s.key, s.value) },
                      { title: 'Delete', onClick: () => setDeleteKey(s.key) },
                    ]}
                  />
                </Td>
              </Tr>
            ))}
          </Tbody>
        </Table>
      )}

      {/* Set/Edit Modal */}
      <Modal
        variant={ModalVariant.small}
        isOpen={isModalOpen}
        onClose={closeModal}
        title="Set Setting"
        actions={[
          <Button
            key="save"
            variant="primary"
            isDisabled={!editKey || !editValue}
            isLoading={setMutation.isPending}
            onClick={() => setMutation.mutate({ key: editKey, value: editValue })}
          >
            Save
          </Button>,
          <Button key="cancel" variant="link" onClick={closeModal}>Cancel</Button>,
        ]}
      >
        <Form>
          <FormGroup label="Key" isRequired fieldId="setting-key">
            <TextInput id="setting-key" value={editKey} onChange={(_e, v) => setEditKey(v)} isRequired />
          </FormGroup>
          <FormGroup label="Type" fieldId="setting-type">
            <FormSelect id="setting-type" value={editType} onChange={(_e, v) => setEditType(v)}>
              <FormSelectOption value="string" label="String" />
              <FormSelectOption value="bool" label="Boolean" />
              <FormSelectOption value="int" label="Integer" />
            </FormSelect>
          </FormGroup>
          <FormGroup label="Value" isRequired fieldId="setting-value">
            <TextInput id="setting-value" value={editValue} onChange={(_e, v) => setEditValue(v)} isRequired />
          </FormGroup>
        </Form>
      </Modal>

      <ConfirmModal
        title="Delete Setting"
        message={`Delete setting "${deleteKey}"?`}
        isOpen={deleteKey !== null}
        onConfirm={() => deleteKey && deleteMutation.mutate(deleteKey)}
        onCancel={() => setDeleteKey(null)}
        variant="danger"
      />
    </PageSection>
  );
};

export default Settings;
