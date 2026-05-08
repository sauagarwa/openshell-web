import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Button,
  Divider,
  FormGroup,
  FormSelect,
  FormSelectOption,
  PageSection,
  Switch,
  TextInput,
  Title,
  Wizard,
  WizardStep,
  Split,
  SplitItem,
} from '@patternfly/react-core';
import { PlusCircleIcon, MinusCircleIcon } from '@patternfly/react-icons';
import { sandboxApi, providerApi } from '../../api/client';
import { SandboxTemplateCards } from '../../components/SandboxTemplateCards';
import { YamlEditor } from '../../components/YamlEditor';
import { SANDBOX_TEMPLATES } from '../../api/types';
import type { Provider } from '../../api/types';

export const SandboxCreate: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  // Form state
  const [name, setName] = useState('');
  const [fromTemplate, setFromTemplate] = useState('base');
  const [customImage, setCustomImage] = useState('');
  const [gpuEnabled, setGpuEnabled] = useState(false);
  const [gpuDevice, setGpuDevice] = useState('');
  const [selectedProviders, setSelectedProviders] = useState<string[]>([]);
  const [useDefaultPolicy, setUseDefaultPolicy] = useState(true);
  const [policyYaml, setPolicyYaml] = useState('');
  const [labels, setLabels] = useState<Array<{ key: string; value: string }>>([
    { key: '', value: '' },
  ]);

  const { data: providers = [] } = useQuery<Provider[]>({
    queryKey: ['providers'],
    queryFn: providerApi.list,
  });

  const createMutation = useMutation({
    mutationFn: (spec: Record<string, unknown>) => sandboxApi.create(spec as Parameters<typeof sandboxApi.create>[0]),
    onSuccess: (sandbox) => {
      queryClient.invalidateQueries({ queryKey: ['sandboxes'] });
      navigate(`/sandboxes/${(sandbox as any).sandbox?.metadata?.name ?? (sandbox as any).metadata?.name ?? ''}`);

    },
  });

  const templateOptions = [
    ...SANDBOX_TEMPLATES.map((t) => ({
      value: t.name,
      label: t.displayName,
    })),
    { value: '__custom__', label: 'Custom Image' },
  ];

  const isCustomImage = fromTemplate === '__custom__';

  const addLabel = () =>
    setLabels((prev) => [...prev, { key: '', value: '' }]);

  const removeLabel = (idx: number) =>
    setLabels((prev) => prev.filter((_, i) => i !== idx));

  const updateLabel = (idx: number, field: 'key' | 'value', val: string) => {
    setLabels((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], [field]: val };
      return next;
    });
  };

  const toggleProvider = (provName: string) => {
    setSelectedProviders((prev) =>
      prev.includes(provName)
        ? prev.filter((p) => p !== provName)
        : [...prev, provName],
    );
  };

  const handleCreate = () => {
    const labelsObj: Record<string, string> = {};
    labels.forEach((l) => {
      if (l.key.trim()) labelsObj[l.key.trim()] = l.value;
    });

    const spec: Record<string, unknown> = {
      name: name || undefined,
      from: isCustomImage ? undefined : fromTemplate,
      image: isCustomImage ? customImage : undefined,
      gpu: gpuEnabled || undefined,
      gpuDevice: gpuEnabled && gpuDevice ? gpuDevice : undefined,
      providers: selectedProviders.length > 0 ? selectedProviders : undefined,
      policy: !useDefaultPolicy && policyYaml ? policyYaml : undefined,
      labels: Object.keys(labelsObj).length > 0 ? labelsObj : undefined,
    };

    createMutation.mutate(spec);
  };

  return (
    <PageSection className="os-page-section">
      <Title headingLevel="h1" size="2xl" style={{ marginBottom: '1rem' }}>
        Create Sandbox
      </Title>

      {/* Quick Create */}
      <Title headingLevel="h2" size="lg" style={{ marginBottom: '1rem' }}>
        Quick Create
      </Title>
      <SandboxTemplateCards />

      <Divider style={{ margin: '2rem 0' }} />

      {/* Advanced Create */}
      <Title headingLevel="h2" size="lg" style={{ marginBottom: '1rem' }}>
        Advanced Create
      </Title>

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

      <Wizard onClose={() => navigate('/sandboxes')}>
        <WizardStep name="Source" id="step-source">
          <FormGroup label="Sandbox Name" fieldId="sandbox-name">
            <TextInput
              id="sandbox-name"
              value={name}
              onChange={(_e, val) => setName(val)}
              placeholder="my-sandbox (auto-generated if empty)"
            />
          </FormGroup>
          <FormGroup
            label="From"
            fieldId="from-template"
            style={{ marginTop: '1rem' }}
          >
            <FormSelect
              id="from-template"
              value={fromTemplate}
              onChange={(_e, val) => setFromTemplate(val)}
            >
              {templateOptions.map((opt) => (
                <FormSelectOption
                  key={opt.value}
                  value={opt.value}
                  label={opt.label}
                />
              ))}
            </FormSelect>
          </FormGroup>
          {isCustomImage && (
            <FormGroup
              label="Custom Image"
              isRequired
              fieldId="custom-image"
              style={{ marginTop: '1rem' }}
            >
              <TextInput
                id="custom-image"
                value={customImage}
                onChange={(_e, val) => setCustomImage(val)}
                placeholder="ghcr.io/org/image:tag"
              />
            </FormGroup>
          )}
        </WizardStep>

        <WizardStep name="Configuration" id="step-config">
          <FormGroup label="GPU" fieldId="gpu-toggle">
            <Switch
              id="gpu-toggle"
              label="Enable GPU"
              isChecked={gpuEnabled}
              onChange={(_e, checked) => setGpuEnabled(checked)}
            />
          </FormGroup>
          {gpuEnabled && (
            <FormGroup
              label="GPU Device"
              fieldId="gpu-device"
              style={{ marginTop: '1rem' }}
            >
              <TextInput
                id="gpu-device"
                value={gpuDevice}
                onChange={(_e, val) => setGpuDevice(val)}
                placeholder="nvidia.com/gpu (optional)"
              />
            </FormGroup>
          )}
          <FormGroup
            label="Providers"
            fieldId="providers"
            style={{ marginTop: '1rem' }}
          >
            {providers.length === 0 ? (
              <p style={{ color: '#aaa' }}>
                No providers configured.{' '}
                <Button
                  variant="link"
                  isInline
                  onClick={() => navigate('/providers/create')}
                >
                  Add one
                </Button>
              </p>
            ) : (
              providers.map((p) => (
                <div key={p.metadata.name} style={{ marginBottom: '0.25rem' }}>
                  <label>
                    <input
                      type="checkbox"
                      checked={selectedProviders.includes(p.metadata.name)}
                      onChange={() => toggleProvider(p.metadata.name)}
                      style={{ marginRight: '0.5rem' }}
                    />
                    {p.metadata.name} ({p.type})
                  </label>
                </div>
              ))
            )}
          </FormGroup>
        </WizardStep>

        <WizardStep name="Policy" id="step-policy">
          <FormGroup label="Policy" fieldId="policy-toggle">
            <Switch
              id="policy-toggle"
              label="Use Default Policy"
              isChecked={useDefaultPolicy}
              onChange={(_e, checked) => setUseDefaultPolicy(checked)}
            />
          </FormGroup>
          {!useDefaultPolicy && (
            <div style={{ marginTop: '1rem' }}>
              <YamlEditor
                value={policyYaml}
                onChange={setPolicyYaml}
                height="300px"
              />
            </div>
          )}
        </WizardStep>

        <WizardStep name="Labels" id="step-labels">
          {labels.map((label, idx) => (
            <Split hasGutter key={idx} style={{ marginBottom: '0.5rem' }}>
              <SplitItem isFilled>
                <TextInput
                  aria-label={`Label key ${idx}`}
                  value={label.key}
                  onChange={(_e, val) => updateLabel(idx, 'key', val)}
                  placeholder="key"
                />
              </SplitItem>
              <SplitItem isFilled>
                <TextInput
                  aria-label={`Label value ${idx}`}
                  value={label.value}
                  onChange={(_e, val) => updateLabel(idx, 'value', val)}
                  placeholder="value"
                />
              </SplitItem>
              <SplitItem>
                <Button
                  variant="plain"
                  aria-label="Remove label"
                  onClick={() => removeLabel(idx)}
                  isDisabled={labels.length === 1}
                >
                  <MinusCircleIcon />
                </Button>
              </SplitItem>
            </Split>
          ))}
          <Button
            variant="link"
            icon={<PlusCircleIcon />}
            onClick={addLabel}
          >
            Add label
          </Button>
        </WizardStep>

        <WizardStep
          name="Review"
          id="step-review"
          footer={{
            nextButtonText: 'Create',
            onNext: handleCreate,
            isNextDisabled: createMutation.isPending,
          }}
        >
          <Title headingLevel="h3" size="md">
            Review
          </Title>
          <div style={{ marginTop: '1rem' }}>
            <p>
              <strong>Name:</strong> {name || '(auto-generated)'}
            </p>
            <p>
              <strong>From:</strong>{' '}
              {isCustomImage ? `Custom: ${customImage}` : fromTemplate}
            </p>
            <p>
              <strong>GPU:</strong>{' '}
              {gpuEnabled ? gpuDevice || 'Enabled' : 'Disabled'}
            </p>
            <p>
              <strong>Providers:</strong>{' '}
              {selectedProviders.length > 0
                ? selectedProviders.join(', ')
                : 'None'}
            </p>
            <p>
              <strong>Policy:</strong>{' '}
              {useDefaultPolicy ? 'Default' : 'Custom'}
            </p>
            <p>
              <strong>Labels:</strong>{' '}
              {labels.filter((l) => l.key.trim()).length > 0
                ? labels
                    .filter((l) => l.key.trim())
                    .map((l) => `${l.key}=${l.value}`)
                    .join(', ')
                : 'None'}
            </p>
          </div>
        </WizardStep>
      </Wizard>
    </PageSection>
  );
};
