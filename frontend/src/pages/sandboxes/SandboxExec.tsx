import React, { useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ActionGroup,
  Breadcrumb,
  BreadcrumbItem,
  Button,
  Checkbox,
  Form,
  FormGroup,
  PageSection,
  Split,
  SplitItem,
  TextInput,
  Title,
} from '@patternfly/react-core';
import { useExecStream } from '../../api/websocket';
import { TerminalOutput } from '../../components/TerminalOutput';

export const SandboxExec: React.FC = () => {
  const { name } = useParams<{ name: string }>();
  const navigate = useNavigate();

  const [command, setCommand] = useState('');
  const [workdir, setWorkdir] = useState('');
  const [timeout, setTimeout_] = useState('30');
  const [tty, setTty] = useState(false);

  const { messages, connected, send, error } = useExecStream(name ?? null);

  const outputLines = messages
    .map((m) => {
      if (typeof m === 'string') return m;
      if (m.payload?.output) return m.payload.output;
      if (m.error) return `\x1b[31mError: ${m.error}\x1b[0m`;
      return '';
    })
    .filter(Boolean);

  const handleRun = useCallback(() => {
    if (!command.trim()) return;
    send({
      type: 'exec',
      payload: {
        command: command.trim(),
        workdir: workdir || undefined,
        timeout: parseInt(timeout, 10) || 30,
        tty,
      },
    });
  }, [command, workdir, timeout, tty, send]);

  const handleTerminalData = useCallback(
    (data: string) => {
      if (tty) {
        send({ type: 'stdin', payload: { data } });
      }
    },
    [tty, send],
  );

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
        <BreadcrumbItem
          onClick={() => navigate(`/sandboxes/${name}`)}
          component="button"
        >
          {name}
        </BreadcrumbItem>
        <BreadcrumbItem isActive>Exec</BreadcrumbItem>
      </Breadcrumb>

      <Title headingLevel="h1" size="2xl" style={{ marginBottom: '1rem' }}>
        Exec: {name}
      </Title>

      <Form isHorizontal style={{ marginBottom: '1rem' }}>
        <Split hasGutter>
          <SplitItem isFilled>
            <FormGroup label="Command" isRequired fieldId="exec-cmd">
              <TextInput
                id="exec-cmd"
                value={command}
                onChange={(_e, val) => setCommand(val)}
                placeholder="ls -la"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleRun();
                }}
              />
            </FormGroup>
          </SplitItem>
          <SplitItem>
            <FormGroup label="Working Dir" fieldId="exec-workdir">
              <TextInput
                id="exec-workdir"
                value={workdir}
                onChange={(_e, val) => setWorkdir(val)}
                placeholder="/workspace"
              />
            </FormGroup>
          </SplitItem>
          <SplitItem>
            <FormGroup label="Timeout (s)" fieldId="exec-timeout">
              <TextInput
                id="exec-timeout"
                type="number"
                value={timeout}
                onChange={(_e, val) => setTimeout_(val)}
                style={{ width: '80px' }}
              />
            </FormGroup>
          </SplitItem>
          <SplitItem>
            <FormGroup label="TTY" fieldId="exec-tty">
              <Checkbox
                id="exec-tty"
                label="Enable"
                isChecked={tty}
                onChange={(_e, checked) => setTty(checked)}
              />
            </FormGroup>
          </SplitItem>
        </Split>
        <ActionGroup>
          <Button
            variant="primary"
            onClick={handleRun}
            isDisabled={!command.trim() || !connected}
          >
            Run
          </Button>
          <span style={{ color: connected ? '#3e8635' : '#ef4444', marginLeft: '0.5rem' }}>
            {connected ? 'Connected' : 'Disconnected'}
          </span>
        </ActionGroup>
      </Form>

      {error && (
        <p style={{ color: '#ef4444', marginBottom: '0.5rem' }}>
          Connection error: {error}
        </p>
      )}

      <div style={{ height: 'calc(100vh - 400px)', minHeight: '300px' }}>
        <TerminalOutput
          data={outputLines}
          readOnly={!tty}
          onData={tty ? handleTerminalData : undefined}
        />
      </div>
    </PageSection>
  );
};
