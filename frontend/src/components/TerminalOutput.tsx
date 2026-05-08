import React, { useEffect, useRef } from 'react';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import '@xterm/xterm/css/xterm.css';

interface TerminalOutputProps {
  data?: string[];
  onData?: (data: string) => void;
  readOnly?: boolean;
}

export const TerminalOutput: React.FC<TerminalOutputProps> = ({
  data,
  onData,
  readOnly = true,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const termRef = useRef<Terminal | null>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);
  const writtenCountRef = useRef(0);

  useEffect(() => {
    if (!containerRef.current) return;

    const term = new Terminal({
      cursorBlink: !readOnly,
      disableStdin: readOnly,
      theme: {
        background: '#000000',
        foreground: '#e0e0e0',
        cursor: '#e0e0e0',
        selectionBackground: '#333',
        black: '#000000',
        red: '#ef4444',
        green: '#22c55e',
        yellow: '#f0ab00',
        blue: '#3b82f6',
        magenta: '#a855f7',
        cyan: '#06b6d4',
        white: '#e0e0e0',
        brightBlack: '#666',
        brightRed: '#ff6b6b',
        brightGreen: '#4ade80',
        brightYellow: '#fbbf24',
        brightBlue: '#60a5fa',
        brightMagenta: '#c084fc',
        brightCyan: '#22d3ee',
        brightWhite: '#ffffff',
      },
      fontSize: 13,
      fontFamily: '"JetBrains Mono", "Fira Code", "Cascadia Code", monospace',
      scrollback: 5000,
      convertEol: true,
    });

    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);
    term.open(containerRef.current);

    // Delay fit to ensure container has dimensions
    requestAnimationFrame(() => {
      try {
        fitAddon.fit();
      } catch {
        // ignore fit errors during mount
      }
    });

    termRef.current = term;
    fitAddonRef.current = fitAddon;

    if (onData) {
      term.onData((d) => onData(d));
    }

    const handleResize = () => {
      try {
        fitAddon.fit();
      } catch {
        // ignore
      }
    };

    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      term.dispose();
      termRef.current = null;
      fitAddonRef.current = null;
      writtenCountRef.current = 0;
    };
  }, [readOnly, onData]);

  // Write new data lines
  useEffect(() => {
    if (!termRef.current || !data) return;

    const newLines = data.slice(writtenCountRef.current);
    for (const line of newLines) {
      termRef.current.writeln(line);
    }
    writtenCountRef.current = data.length;
  }, [data]);

  return <div ref={containerRef} className="os-terminal-container" />;
};
