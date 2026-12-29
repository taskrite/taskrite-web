import React from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import tokens from './tokens.json';

const swatch: React.CSSProperties = {
  width: 56,
  height: 40,
  borderRadius: 8,
  border: '1px solid var(--tr-color-border)',
};
const label: React.CSSProperties = {
  font: '12px/1.4 var(--tr-font-family-sans)',
  color: 'var(--tr-color-text-secondary)',
};
const grid: React.CSSProperties = {
  display: 'grid',
  gap: 16,
  gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
  marginBottom: 32,
};
const heading: React.CSSProperties = {
  font: '600 16px/1.35 var(--tr-font-family-sans)',
  color: 'var(--tr-color-text-primary)',
  margin: '0 0 12px',
};

function Swatches({ entries }: { entries: [string, string][] }) {
  return (
    <div style={grid}>
      {entries.map(([name, value]) => (
        <div key={name} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ ...swatch, background: value }} />
          <div>
            <div style={{ ...label, color: 'var(--tr-color-text-primary)', fontWeight: 600 }}>{name}</div>
            <code style={label}>{value}</code>
          </div>
        </div>
      ))}
    </div>
  );
}

function TokenSheet() {
  const colors: [string, string][] = [
    ...Object.entries(tokens.color).map(([name, token]): [string, string] => [name, `var(--tr-color-${token})`]),
    ...tokens.statusTones.flatMap(tone =>
      tokens.statusParts.map((part): [string, string] => [`${tone}-${part}`, `var(--tr-status-${tone}-${part})`]),
    ),
  ];
  return (
    <div>
      <h2 style={heading}>Surface &amp; text (Tailwind: bg-tr-*, text-tr-*, border-tr-*)</h2>
      <Swatches
        entries={colors
          .filter(([name]) => !tokens.statusTones.some((tone: string) => name.startsWith(`${tone}-`)))
          .map(([name, value]) => [`tr-${name}`, value])}
      />
      <h2 style={heading}>Status</h2>
      <Swatches
        entries={colors
          .filter(([name]) => tokens.statusTones.some((tone: string) => name.startsWith(`${tone}-`)))
          .map(([name, value]) => [`tr-${name}`, value])}
      />
      <h2 style={heading}>Radius (rounded-tr-*) and shadow (shadow-tr-*)</h2>
      <div style={grid}>
        {tokens.radius.map((name: string) => (
          <div
            key={name}
            style={{
              ...swatch,
              width: 120,
              borderRadius: `var(--tr-radius-${name})`,
              background: 'var(--tr-color-surface-primary)',
            }}
          >
            <span style={{ ...label, padding: 8, display: 'block' }}>{name}</span>
          </div>
        ))}
        {tokens.shadow.map((name: string) => (
          <div
            key={name}
            style={{
              ...swatch,
              width: 120,
              border: 0,
              boxShadow: `var(--tr-shadow-${name})`,
              background: 'var(--tr-color-surface-primary)',
            }}
          >
            <span style={{ ...label, padding: 8, display: 'block' }}>{name}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

const meta: Meta<typeof TokenSheet> = { title: 'Design system/Tokens', component: TokenSheet };
export default meta;
export const All: StoryObj<typeof TokenSheet> = {};
