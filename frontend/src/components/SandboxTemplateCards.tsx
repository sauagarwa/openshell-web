import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Card,
  CardBody,
  CardFooter,
  CardTitle,
  Gallery,
  GalleryItem,
  Button,
  Alert,
} from '@patternfly/react-core';
import {
  CubeIcon,
  CodeIcon,
  ServerIcon,
  MobileIcon,
  CloudIcon,
  DatabaseIcon,
} from '@patternfly/react-icons';
import { SANDBOX_TEMPLATES } from '../api/types';
import type { SandboxTemplate } from '../api/types';
import { sandboxApi } from '../api/client';

const TEMPLATE_ICONS: Record<string, React.ReactNode> = {
  base: <CubeIcon />,
  openclaw: <CodeIcon />,
  'openclaw-nvidia': <ServerIcon />,
  droid: <MobileIcon />,
  gemini: <CloudIcon />,
  ollama: <DatabaseIcon />,
};

export const SandboxTemplateCards: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const createMutation = useMutation({
    mutationFn: (template: SandboxTemplate) =>
      sandboxApi.create({ from: template.name }),
    onSuccess: (sandbox) => {
      queryClient.invalidateQueries({ queryKey: ['sandboxes'] });
      navigate(`/sandboxes/${sandbox.metadata.name}`);
    },
  });

  return (
    <div>
      {createMutation.isError && (
        <Alert
          variant="danger"
          title="Failed to create sandbox"
          isInline
          style={{ marginBottom: '1rem' }}
        >
          {(createMutation.error as Error).message}
        </Alert>
      )}
      <Gallery hasGutter minWidths={{ default: '280px' }}>
        {SANDBOX_TEMPLATES.map((tmpl) => (
          <GalleryItem key={tmpl.name}>
            <Card
              className={`os-template-card os-template-card--${tmpl.name}`}
              isSelectable
              isClickable
            >
              <CardTitle>
                <span style={{ marginRight: '0.5rem' }}>
                  {TEMPLATE_ICONS[tmpl.name] ?? <CubeIcon />}
                </span>
                {tmpl.displayName}
              </CardTitle>
              <CardBody>{tmpl.description}</CardBody>
              <CardFooter>
                <Button
                  variant="primary"
                  size="sm"
                  isLoading={
                    createMutation.isPending &&
                    createMutation.variables?.name === tmpl.name
                  }
                  isDisabled={createMutation.isPending}
                  onClick={(e) => {
                    e.stopPropagation();
                    createMutation.mutate(tmpl);
                  }}
                >
                  Create
                </Button>
              </CardFooter>
            </Card>
          </GalleryItem>
        ))}
      </Gallery>
    </div>
  );
};
