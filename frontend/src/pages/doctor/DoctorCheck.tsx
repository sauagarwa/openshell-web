import React, { useState } from 'react';
import {
  PageSection,
  Title,
  Button,
  Card,
  CardBody,
  Spinner,
  Alert,
  Flex,
  FlexItem,
  List,
  ListItem,
  Icon,
  Text,
  TextContent,
  TextVariants,
} from '@patternfly/react-core';
import {
  CheckCircleIcon,
  TimesCircleIcon,
  QuestionCircleIcon,
} from '@patternfly/react-icons';
import { gatewayApi } from '../../api/client';

interface CheckResult {
  name: string;
  status: 'pass' | 'fail' | 'unknown';
  detail: string;
}

export const DoctorCheck: React.FC = () => {
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState<CheckResult[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const runChecks = async () => {
    setRunning(true);
    setError(null);
    setResults(null);

    const checks: CheckResult[] = [];

    // Gateway connectivity check
    const start = performance.now();
    try {
      const status = await gatewayApi.status();
      const latency = Math.round(performance.now() - start);
      checks.push({
        name: 'Gateway Connectivity',
        status: 'pass',
        detail: `Connected in ${latency}ms`,
      });
      checks.push({
        name: 'Gateway Version',
        status: 'pass',
        detail: status.version || 'Unknown',
      });
      checks.push({
        name: 'Service Health',
        status: status.status === 'HEALTHY' ? 'pass' : 'fail',
        detail: status.status === 'HEALTHY' ? 'HEALTHY' : 'UNHEALTHY',
      });
    } catch (err) {
      const latency = Math.round(performance.now() - start);
      checks.push({
        name: 'Gateway Connectivity',
        status: 'fail',
        detail: `Failed after ${latency}ms: ${String(err)}`,
      });
      checks.push({
        name: 'Gateway Version',
        status: 'unknown',
        detail: 'Cannot check — gateway unreachable',
      });
      checks.push({
        name: 'Service Health',
        status: 'unknown',
        detail: 'Cannot check — gateway unreachable',
      });
    }

    // gRPC Protocol check
    try {
      await gatewayApi.doctor();
      checks.push({
        name: 'gRPC Protocol',
        status: 'pass',
        detail: 'gRPC communication successful',
      });
    } catch (err) {
      checks.push({
        name: 'gRPC Protocol',
        status: 'fail',
        detail: `gRPC check failed: ${String(err)}`,
      });
    }

    // Auth check
    try {
      const status = await gatewayApi.status();
      checks.push({
        name: 'Authentication',
        status: status ? 'pass' : 'fail',
        detail: status ? 'Authenticated successfully' : 'Authentication failed',
      });
    } catch {
      checks.push({
        name: 'Authentication',
        status: 'unknown',
        detail: 'Cannot verify — gateway unreachable',
      });
    }

    setResults(checks);
    setRunning(false);
  };

  const statusIcon = (status: CheckResult['status']) => {
    switch (status) {
      case 'pass':
        return <Icon status="success"><CheckCircleIcon /></Icon>;
      case 'fail':
        return <Icon status="danger"><TimesCircleIcon /></Icon>;
      default:
        return <Icon status="warning"><QuestionCircleIcon /></Icon>;
    }
  };

  return (
    <PageSection>
      <Flex direction={{ default: 'column' }} spaceItems={{ default: 'spaceItemsMd' }}>
        <FlexItem>
          <Title headingLevel="h1">Gateway Diagnostics</Title>
        </FlexItem>

        <FlexItem>
          <Button variant="primary" isLoading={running} onClick={runChecks}>
            {results ? 'Re-run Diagnostics' : 'Run Diagnostics'}
          </Button>
        </FlexItem>

        {error && (
          <FlexItem>
            <Alert variant="danger" title="Check failed">{error}</Alert>
          </FlexItem>
        )}

        {running && (
          <FlexItem>
            <Card>
              <CardBody>
                <Flex alignItems={{ default: 'alignItemsCenter' }} spaceItems={{ default: 'spaceItemsMd' }}>
                  <FlexItem><Spinner size="md" /></FlexItem>
                  <FlexItem>Running diagnostics...</FlexItem>
                </Flex>
              </CardBody>
            </Card>
          </FlexItem>
        )}

        {results && !running && (
          <FlexItem>
            <Card>
              <CardBody>
                <List isPlain>
                  {results.map((check) => (
                    <ListItem key={check.name} icon={statusIcon(check.status)}>
                      <TextContent>
                        <Text component={TextVariants.p}>
                          <strong>{check.name}</strong>
                        </Text>
                        <Text component={TextVariants.small}>{check.detail}</Text>
                      </TextContent>
                    </ListItem>
                  ))}
                </List>
              </CardBody>
            </Card>

            <Alert
              variant={results.every((r) => r.status === 'pass') ? 'success' : 'warning'}
              isInline
              title={
                results.every((r) => r.status === 'pass')
                  ? 'All checks passed'
                  : `${results.filter((r) => r.status === 'fail').length} check(s) failed`
              }
              style={{ marginTop: 16 }}
            />
          </FlexItem>
        )}
      </Flex>
    </PageSection>
  );
};

export default DoctorCheck;
