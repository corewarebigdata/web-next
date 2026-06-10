'use client';

import React from 'react';

interface Props {
  score: number;
  max?: number;
  color?: string;
}

export default function ScoreDots({ score, max = 5, color = '#4caf50' }: Props) {
  const filled = Math.round(score);
  return (
    <span style={{ display: 'inline-flex', gap: 3 }}>
      {Array.from({ length: max }, (_, i) => (
        <span
          key={i}
          style={{
            width: 8,
            height: 8,
            borderRadius: '50%',
            background: i < filled ? color : '#333',
            display: 'inline-block',
          }}
        />
      ))}
    </span>
  );
}
