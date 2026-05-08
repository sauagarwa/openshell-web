import React, { useCallback } from 'react';
import Editor, { type OnChange } from '@monaco-editor/react';

interface YamlEditorProps {
  value: string;
  onChange?: (value: string) => void;
  readOnly?: boolean;
  height?: string | number;
}

export const YamlEditor: React.FC<YamlEditorProps> = ({
  value,
  onChange,
  readOnly = false,
  height = '500px',
}) => {
  const handleChange: OnChange = useCallback(
    (val) => {
      if (onChange && val !== undefined) {
        onChange(val);
      }
    },
    [onChange],
  );

  return (
    <div className="os-yaml-editor" style={{ height }}>
      <Editor
        height="100%"
        language="yaml"
        theme="vs-dark"
        value={value}
        onChange={handleChange}
        options={{
          readOnly,
          minimap: { enabled: false },
          scrollBeyondLastLine: false,
          fontSize: 13,
          fontFamily: '"JetBrains Mono", "Fira Code", monospace',
          lineNumbers: 'on',
          renderWhitespace: 'boundary',
          tabSize: 2,
          wordWrap: 'on',
          automaticLayout: true,
          folding: true,
          bracketPairColorization: { enabled: true },
        }}
      />
    </div>
  );
};
