import React, { useState, useEffect, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  PageSection,
  Title,
  Button,
  Toolbar,
  ToolbarContent,
  ToolbarItem,
  Alert,
  TextInput,
  FormSelect,
  FormSelectOption,
  Switch,
  Flex,
  FlexItem,
} from '@patternfly/react-core';
import { sandboxApi, logApi } from '../../api/client';
import { useLogStream } from '../../api/websocket';
import type { LogLine } from '../../api/types';
import { TerminalOutput } from '../../components/TerminalOutput';

const LEVEL_COLORS: Record<string, string> = {
  ERROR: '\x1b[31m',
  WARN: '\x1b[33m',
  INFO: '\x1b[32m',
  DEBUG: '\x1b[36m',
  TRACE: '\x1b[90m',
};
const RESET = '\x1b[0m';

function formatLogLine(log: LogLine): string {
  const color = LEVEL_COLORS[log.level?.toUpperCase()] || '';
  const ts = log.timestamp ? new Date(log.timestamp).toISOString() : '';
  const src = log.source ? `[${log.source}]` : '';
  return `${color}${ts} ${log.level?.padEnd(5)} ${src} ${log.message}${RESET}`;
}

export const LogViewer: React.FC = () => {
  const { name: routeName } = useParams<{ name: string }>();
  const [sandbox, setSandbox] = useState(routeName || '');
  const [source, setSource] = useState('all');
  const [level, setLevel] = useState('');
  const [since, setSince] = useState('');
  const [lines, setLines] = useState('200');
  const [tailing, setTailing] = useState(false);
  const [logData, setLogData] = useState<string[]>([]);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const { data: sandboxes } = useQuery({
    queryKey: ['sandboxes-list'],
    queryFn: () => sandboxApi.list(),
  });

  const { messages: streamMessages, connected: streamConnected } = useLogStream(
    tailing ? sandbox : '',
    { level: level || undefined }
  );

  useEffect(() => {
    if (streamMessages.length > 0) {
      const newLines = streamMessages.map((msg) => {
        if (msg.payload && typeof msg.payload === 'object') {
          return formatLogLine(msg.payload as LogLine);
        }
        return String(msg.payload);
      });
      setLogData((prev) => [...prev, ...newLines]);
    }
  }, [streamMessages]);

  const handleFetch = useCallback(async () => {
    if (!sandbox) return;
    setFetchError(null);
    try {
      const result = await logApi.fetch({
        sandbox,
        lines: parseInt(lines, 10),
        since: since || undefined,
        source: source !== 'all' ? (source as 'gateway' | 'sandbox') : undefined,
        level: level || undefined,
      });
      const formatted = (result || []).map(formatLogLine);
      setLogData(formatted);
    } catch (err) {
      setFetchError(String(err));
    }
  }, [sandbox, lines, since, source, level]);

  const handleClear = () => setLogData([]);

  return (
    <PageSection>
      <Flex direction={{ default: 'column' }} spaceItems={{ default: 'spaceItemsMd' }}>
        <FlexItem>
          <Title headingLevel="h1">Log Viewer</Title>
        </FlexItem>

        <FlexItem>
          <Toolbar>
            <ToolbarContent>
              <ToolbarItem>
                <FormSelect
                  value={sandbox}
                  onChange={(_e, v) => setSandbox(v)}
                  aria-label="Sandbox"
                  style={{ minWidth: 200 }}
                >
                  <FormSelectOption value="" label="Select sandbox..." />
                  {(sandboxes || []).map((s) => (
                    <FormSelectOption key={s.metadata.name} value={s.metadata.name} label={s.metadata.name} />
                  ))}
                </FormSelect>
              </ToolbarItem>
              <ToolbarItem>
                <FormSelect value={source} onChange={(_e, v) => setSource(v)} aria-label="Source">
                  <FormSelectOption value="all" label="All Sources" />
                  <FormSelectOption value="gateway" label="Gateway" />
                  <FormSelectOption value="sandbox" label="Sandbox" />
                </FormSelect>
              </ToolbarItem>
              <ToolbarItem>
                <FormSelect value={level} onChange={(_e, v) => setLevel(v)} aria-label="Level">
                  <FormSelectOption value="" label="All Levels" />
                  <FormSelectOption value="ERROR" label="Error" />
                  <FormSelectOption value="WARN" label="Warn" />
                  <FormSelectOption value="INFO" label="Info" />
                  <FormSelectOption value="DEBUG" label="Debug" />
                  <FormSelectOption value="TRACE" label="Trace" />
                </FormSelect>
              </ToolbarItem>
              <ToolbarItem>
                <TextInput
                  value={since}
                  onChange={(_e, v) => setSince(v)}
                  placeholder="Since (e.g. 5m, 1h)"
                  aria-label="Since"
                  style={{ width: 140 }}
                />
              </ToolbarItem>
              <ToolbarItem>
                <TextInput
                  value={lines}
                  onChange={(_e, v) => setLines(v)}
                  type="number"
                  placeholder="Lines"
                  aria-label="Lines"
                  style={{ width: 80 }}
                />
              </ToolbarItem>
              <ToolbarItem>
                <Button variant="primary" isDisabled={!sandbox || tailing} onClick={handleFetch}>
                  Fetch
                </Button>
              </ToolbarItem>
              <ToolbarItem>
                <Switch
                  id="tail-toggle"
                  label="Tail"
                  isChecked={tailing}
                  onChange={(_e, checked) => setTailing(checked)}
                  isDisabled={!sandbox}
                />
              </ToolbarItem>
              <ToolbarItem>
                <Button variant="secondary" onClick={handleClear}>Clear</Button>
              </ToolbarItem>
            </ToolbarContent>
          </Toolbar>
        </FlexItem>

        {tailing && (
          <FlexItem>
            <Alert
              variant={streamConnected ? 'success' : 'warning'}
              isInline
              title={streamConnected ? 'Streaming logs...' : 'Connecting...'}
            />
          </FlexItem>
        )}

        {fetchError && (
          <FlexItem>
            <Alert variant="danger" isInline title="Fetch error">{fetchError}</Alert>
          </FlexItem>
        )}

        <FlexItem>
          <TerminalOutput data={logData} readOnly />
        </FlexItem>
      </Flex>
    </PageSection>
  );
};

export default LogViewer;
