import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Button,
  PageSection,
  Pagination,
  SearchInput,
  Title,
  Toolbar,
  ToolbarContent,
  ToolbarItem,
  Dropdown,
  DropdownItem,
  DropdownList,
  MenuToggle,
} from '@patternfly/react-core';
import {
  Table,
  Thead,
  Tr,
  Th,
  Tbody,
  Td,
} from '@patternfly/react-table';
import {
  PlusCircleIcon,
  SyncAltIcon,
  EllipsisVIcon,
} from '@patternfly/react-icons';
import { sandboxApi } from '../../api/client';
import { StatusBadge } from '../../components/StatusBadge';
import { ConfirmModal } from '../../components/ConfirmModal';
import type { Sandbox } from '../../api/types';

export const SandboxList: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchValue, setSearchValue] = useState('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(20);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [openActionMenu, setOpenActionMenu] = useState<string | null>(null);

  const { data: sandboxes = [], isLoading, refetch } = useQuery<Sandbox[]>({
    queryKey: ['sandboxes'],
    queryFn: sandboxApi.list,
    refetchInterval: 10_000,
  });

  const deleteMutation = useMutation({
    mutationFn: sandboxApi.delete,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sandboxes'] });
      setDeleteTarget(null);
    },
  });

  const filtered = useMemo(() => {
    if (!searchValue) return sandboxes;
    const lower = searchValue.toLowerCase();
    return sandboxes.filter((sb) => sb.metadata.name.toLowerCase().includes(lower));
  }, [sandboxes, searchValue]);

  const paginated = useMemo(() => {
    const start = (page - 1) * perPage;
    return filtered.slice(start, start + perPage);
  }, [filtered, page, perPage]);

  return (
    <PageSection className="os-page-section">
      <Title headingLevel="h1" size="2xl" style={{ marginBottom: '1rem' }}>
        Sandboxes
      </Title>

      <Toolbar>
        <ToolbarContent>
          <ToolbarItem>
            <Button
              variant="primary"
              icon={<PlusCircleIcon />}
              onClick={() => navigate('/sandboxes/create')}
            >
              Create Sandbox
            </Button>
          </ToolbarItem>
          <ToolbarItem>
            <Button
              variant="plain"
              aria-label="Refresh"
              onClick={() => refetch()}
            >
              <SyncAltIcon />
            </Button>
          </ToolbarItem>
          <ToolbarItem variant="search-filter">
            <SearchInput
              placeholder="Filter by name..."
              value={searchValue}
              onChange={(_e, val) => setSearchValue(val)}
              onClear={() => setSearchValue('')}
            />
          </ToolbarItem>
          <ToolbarItem variant="pagination" align={{ default: 'alignRight' }}>
            <Pagination
              itemCount={filtered.length}
              perPage={perPage}
              page={page}
              onSetPage={(_e, p) => setPage(p)}
              onPerPageSelect={(_e, pp) => {
                setPerPage(pp);
                setPage(1);
              }}
              isCompact
            />
          </ToolbarItem>
        </ToolbarContent>
      </Toolbar>

      <Table aria-label="Sandbox list" variant="compact">
        <Thead>
          <Tr>
            <Th>Name</Th>
            <Th>Phase</Th>
            <Th>Image</Th>
            <Th>Created At</Th>
            <Th>GPU</Th>
            <Th>Actions</Th>
          </Tr>
        </Thead>
        <Tbody>
          {isLoading ? (
            <Tr>
              <Td colSpan={6}>Loading...</Td>
            </Tr>
          ) : paginated.length === 0 ? (
            <Tr>
              <Td colSpan={6}>
                <div className="os-empty-state">No sandboxes found</div>
              </Td>
            </Tr>
          ) : (
            paginated.map((sb) => {
              const name = sb.metadata.name;
              return (
              <Tr
                key={name}
                isClickable
                onRowClick={() => navigate(`/sandboxes/${name}`)}
              >
                <Td dataLabel="Name">{name}</Td>
                <Td dataLabel="Phase">
                  <StatusBadge phase={sb.phase || 'UNKNOWN'} isCompact />
                </Td>
                <Td dataLabel="Image">
                  <code style={{ fontSize: '0.85rem' }}>{sb.spec?.template?.image ?? '—'}</code>
                </Td>
                <Td dataLabel="Created At">
                  {new Date(sb.metadata.created_at_ms).toLocaleString()}
                </Td>
                <Td dataLabel="GPU">
                  {sb.spec?.gpu ? sb.spec?.gpu_device ?? 'Yes' : 'No'}
                </Td>
                <Td dataLabel="Actions" isActionCell>
                  <Dropdown
                    isOpen={openActionMenu === name}
                    onOpenChange={(open) =>
                      setOpenActionMenu(open ? name : null)
                    }
                    toggle={(toggleRef) => (
                      <MenuToggle
                        ref={toggleRef}
                        variant="plain"
                        aria-label="Actions"
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenActionMenu(
                            openActionMenu === name ? null : name,
                          );
                        }}
                      >
                        <EllipsisVIcon />
                      </MenuToggle>
                    )}
                    popperProps={{ position: 'right' }}
                  >
                    <DropdownList>
                      <DropdownItem
                        key="details"
                        onClick={() => navigate(`/sandboxes/${name}`)}
                      >
                        View Details
                      </DropdownItem>
                      <DropdownItem
                        key="exec"
                        onClick={() => navigate(`/sandboxes/${name}/exec`)}
                      >
                        Exec
                      </DropdownItem>
                      <DropdownItem
                        key="logs"
                        onClick={() => navigate(`/sandboxes/${name}/logs`)}
                      >
                        View Logs
                      </DropdownItem>
                      <DropdownItem
                        key="policy"
                        onClick={() =>
                          navigate(`/sandboxes/${name}/policy`)
                        }
                      >
                        Policy
                      </DropdownItem>
                      <DropdownItem
                        key="delete"
                        onClick={() => {
                          setOpenActionMenu(null);
                          setDeleteTarget(name);
                        }}
                        isDanger
                      >
                        Delete
                      </DropdownItem>
                    </DropdownList>
                  </Dropdown>
                </Td>
              </Tr>
              );
            })
          )}
        </Tbody>
      </Table>

      <ConfirmModal
        isOpen={!!deleteTarget}
        title="Delete Sandbox"
        message={`Are you sure you want to delete sandbox "${deleteTarget}"? This action cannot be undone.`}
        variant="danger"
        confirmText="Delete"
        typeToConfirm={deleteTarget ?? ''}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget)}
        onCancel={() => setDeleteTarget(null)}
      />
    </PageSection>
  );
};
