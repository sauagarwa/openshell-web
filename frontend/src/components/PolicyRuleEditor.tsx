import React, { useState } from 'react';
import {
  ActionGroup,
  Button,
  Form,
  FormGroup,
  FormSection,
  FormSelect,
  FormSelectOption,
  TextInput,
  Switch,
  Split,
  SplitItem,
} from '@patternfly/react-core';
import { PlusCircleIcon, MinusCircleIcon } from '@patternfly/react-icons';

interface PolicyRuleEditorProps {
  onApply: (ops: Record<string, unknown>) => void;
  isLoading?: boolean;
  existingEndpoints?: Array<{ host: string; port: number }>;
}

interface EndpointForm {
  host: string;
  port: string;
  protocol: string;
  tlsMode: string;
  enforcement: string;
  access: string;
  binaryPaths: string;
}

interface RuleForm {
  method: string;
  pathPattern: string;
  action: 'allow' | 'deny';
}

const EMPTY_ENDPOINT: EndpointForm = {
  host: '',
  port: '443',
  protocol: '',
  tlsMode: '',
  enforcement: 'strict',
  access: 'allow',
  binaryPaths: '',
};

const EMPTY_RULE: RuleForm = {
  method: 'GET',
  pathPattern: '/**',
  action: 'allow',
};

export const PolicyRuleEditor: React.FC<PolicyRuleEditorProps> = ({
  onApply,
  isLoading = false,
  existingEndpoints = [],
}) => {
  const [addEndpoints, setAddEndpoints] = useState<EndpointForm[]>([
    { ...EMPTY_ENDPOINT },
  ]);
  const [removeEndpoints, setRemoveEndpoints] = useState<
    Array<{ host: string; port: string }>
  >([]);
  const [rules, setRules] = useState<RuleForm[]>([{ ...EMPTY_RULE }]);
  const [useRemove, setUseRemove] = useState(false);

  const updateEndpoint = (
    idx: number,
    field: keyof EndpointForm,
    value: string,
  ) => {
    setAddEndpoints((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], [field]: value };
      return next;
    });
  };

  const addEndpointRow = () =>
    setAddEndpoints((prev) => [...prev, { ...EMPTY_ENDPOINT }]);

  const removeEndpointRow = (idx: number) =>
    setAddEndpoints((prev) => prev.filter((_, i) => i !== idx));

  const updateRule = (idx: number, field: keyof RuleForm, value: string) => {
    setRules((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], [field]: value };
      return next;
    });
  };

  const addRuleRow = () => setRules((prev) => [...prev, { ...EMPTY_RULE }]);

  const removeRuleRow = (idx: number) =>
    setRules((prev) => prev.filter((_, i) => i !== idx));

  const handleApply = () => {
    const ops: Record<string, unknown> = {};

    // Add endpoints
    const validEndpoints = addEndpoints.filter((ep) => ep.host.trim());
    if (validEndpoints.length > 0) {
      ops.add_endpoints = validEndpoints.map((ep) => ({
        host: ep.host,
        port: parseInt(ep.port, 10),
        protocol: ep.protocol || undefined,
        tls_mode: ep.tlsMode || undefined,
        enforcement: ep.enforcement,
        access: ep.access,
        binary: ep.binaryPaths
          ? ep.binaryPaths.split(',').map((b) => b.trim())
          : undefined,
      }));
    }

    // Remove endpoints
    if (useRemove && removeEndpoints.length > 0) {
      ops.remove_endpoints = removeEndpoints.map((ep) => ({
        host: ep.host,
        port: parseInt(ep.port, 10),
      }));
    }

    // Rules
    const validRules = rules.filter((r) => r.pathPattern.trim());
    if (validRules.length > 0) {
      ops.rules = validRules.map((r) => ({
        method: r.method,
        path: r.pathPattern,
        action: r.action,
      }));
    }

    onApply(ops);
  };

  return (
    <Form>
      <FormSection title="Add Endpoints">
        {addEndpoints.map((ep, idx) => (
          <Split hasGutter key={idx}>
            <SplitItem isFilled>
              <FormGroup label="Host" isRequired fieldId={`ep-host-${idx}`}>
                <TextInput
                  id={`ep-host-${idx}`}
                  value={ep.host}
                  onChange={(_e, val) => updateEndpoint(idx, 'host', val)}
                  placeholder="api.example.com"
                />
              </FormGroup>
            </SplitItem>
            <SplitItem>
              <FormGroup label="Port" fieldId={`ep-port-${idx}`}>
                <TextInput
                  id={`ep-port-${idx}`}
                  type="number"
                  value={ep.port}
                  onChange={(_e, val) => updateEndpoint(idx, 'port', val)}
                  style={{ width: '80px' }}
                />
              </FormGroup>
            </SplitItem>
            <SplitItem>
              <FormGroup label="Protocol" fieldId={`ep-proto-${idx}`}>
                <FormSelect
                  id={`ep-proto-${idx}`}
                  value={ep.protocol}
                  onChange={(_e, val) => updateEndpoint(idx, 'protocol', val)}
                >
                  <FormSelectOption value="" label="(none)" />
                  <FormSelectOption value="rest" label="REST" />
                  <FormSelectOption value="graphql" label="GraphQL" />
                  <FormSelectOption value="sql" label="SQL" />
                </FormSelect>
              </FormGroup>
            </SplitItem>
            <SplitItem>
              <FormGroup label="TLS" fieldId={`ep-tls-${idx}`}>
                <FormSelect
                  id={`ep-tls-${idx}`}
                  value={ep.tlsMode}
                  onChange={(_e, val) => updateEndpoint(idx, 'tlsMode', val)}
                >
                  <FormSelectOption value="" label="(default)" />
                  <FormSelectOption value="passthrough" label="Passthrough" />
                  <FormSelectOption value="terminate" label="Terminate" />
                  <FormSelectOption value="originate" label="Originate" />
                </FormSelect>
              </FormGroup>
            </SplitItem>
            <SplitItem>
              <FormGroup label="Enforcement" fieldId={`ep-enf-${idx}`}>
                <FormSelect
                  id={`ep-enf-${idx}`}
                  value={ep.enforcement}
                  onChange={(_e, val) =>
                    updateEndpoint(idx, 'enforcement', val)
                  }
                >
                  <FormSelectOption value="strict" label="Strict" />
                  <FormSelectOption value="permissive" label="Permissive" />
                  <FormSelectOption value="audit" label="Audit" />
                </FormSelect>
              </FormGroup>
            </SplitItem>
            <SplitItem>
              <FormGroup label="Access" fieldId={`ep-access-${idx}`}>
                <FormSelect
                  id={`ep-access-${idx}`}
                  value={ep.access}
                  onChange={(_e, val) => updateEndpoint(idx, 'access', val)}
                >
                  <FormSelectOption value="allow" label="Allow" />
                  <FormSelectOption value="deny" label="Deny" />
                </FormSelect>
              </FormGroup>
            </SplitItem>
            <SplitItem>
              <FormGroup label="Binary paths" fieldId={`ep-bin-${idx}`}>
                <TextInput
                  id={`ep-bin-${idx}`}
                  value={ep.binaryPaths}
                  onChange={(_e, val) =>
                    updateEndpoint(idx, 'binaryPaths', val)
                  }
                  placeholder="curl, wget"
                />
              </FormGroup>
            </SplitItem>
            <SplitItem>
              <Button
                variant="plain"
                aria-label="Remove endpoint"
                onClick={() => removeEndpointRow(idx)}
                style={{ marginTop: '1.75rem' }}
                isDisabled={addEndpoints.length === 1}
              >
                <MinusCircleIcon />
              </Button>
            </SplitItem>
          </Split>
        ))}
        <Button
          variant="link"
          icon={<PlusCircleIcon />}
          onClick={addEndpointRow}
        >
          Add another endpoint
        </Button>
      </FormSection>

      <FormSection title="Remove Endpoints">
        <Switch
          id="use-remove"
          label="Remove existing endpoints"
          isChecked={useRemove}
          onChange={(_e, checked) => setUseRemove(checked)}
        />
        {useRemove && (
          <>
            {existingEndpoints.length > 0 ? (
              existingEndpoints.map((ep, idx) => (
                <Split hasGutter key={idx}>
                  <SplitItem>
                    <span>
                      {ep.host}:{ep.port}
                    </span>
                  </SplitItem>
                  <SplitItem>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() =>
                        setRemoveEndpoints((prev) => [
                          ...prev,
                          { host: ep.host, port: String(ep.port) },
                        ])
                      }
                    >
                      Remove
                    </Button>
                  </SplitItem>
                </Split>
              ))
            ) : (
              <p>No existing endpoints to remove.</p>
            )}
          </>
        )}
      </FormSection>

      <FormSection title="Add Allow/Deny Rules">
        {rules.map((rule, idx) => (
          <Split hasGutter key={idx}>
            <SplitItem>
              <FormGroup label="Method" fieldId={`rule-method-${idx}`}>
                <FormSelect
                  id={`rule-method-${idx}`}
                  value={rule.method}
                  onChange={(_e, val) => updateRule(idx, 'method', val)}
                >
                  <FormSelectOption value="GET" label="GET" />
                  <FormSelectOption value="POST" label="POST" />
                  <FormSelectOption value="PUT" label="PUT" />
                  <FormSelectOption value="PATCH" label="PATCH" />
                  <FormSelectOption value="DELETE" label="DELETE" />
                  <FormSelectOption value="*" label="* (all)" />
                </FormSelect>
              </FormGroup>
            </SplitItem>
            <SplitItem isFilled>
              <FormGroup label="Path pattern" fieldId={`rule-path-${idx}`}>
                <TextInput
                  id={`rule-path-${idx}`}
                  value={rule.pathPattern}
                  onChange={(_e, val) => updateRule(idx, 'pathPattern', val)}
                  placeholder="/**"
                />
              </FormGroup>
            </SplitItem>
            <SplitItem>
              <FormGroup label="Action" fieldId={`rule-action-${idx}`}>
                <FormSelect
                  id={`rule-action-${idx}`}
                  value={rule.action}
                  onChange={(_e, val) =>
                    updateRule(idx, 'action', val as 'allow' | 'deny')
                  }
                >
                  <FormSelectOption value="allow" label="Allow" />
                  <FormSelectOption value="deny" label="Deny" />
                </FormSelect>
              </FormGroup>
            </SplitItem>
            <SplitItem>
              <Button
                variant="plain"
                aria-label="Remove rule"
                onClick={() => removeRuleRow(idx)}
                style={{ marginTop: '1.75rem' }}
                isDisabled={rules.length === 1}
              >
                <MinusCircleIcon />
              </Button>
            </SplitItem>
          </Split>
        ))}
        <Button variant="link" icon={<PlusCircleIcon />} onClick={addRuleRow}>
          Add another rule
        </Button>
      </FormSection>

      <ActionGroup>
        <Button
          variant="primary"
          onClick={handleApply}
          isLoading={isLoading}
          isDisabled={isLoading}
        >
          Apply Changes
        </Button>
      </ActionGroup>
    </Form>
  );
};
