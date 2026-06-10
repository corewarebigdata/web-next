'use client';

import React from 'react';
import { REGIME_COLOR } from '@/lib/constants';

interface Item { trade_date: string; market_regime: string; }

export default function RegimeMiniDots({ data }: { data: Item[] }) {
  const sorted = [...data].sort((a, b) => a.trade_date.localeCompare(b.trade_date));
  return (
    <div style={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
      {sorted.map((d, i) => (
        <span
          key={i}
          title={`${d.trade_date}: ${d.market_regime}`}
          style={{
            width: 8,
            height: 8,
            borderRadius: '50%',
            background: REGIME_COLOR[d.market_regime] || '#555',
            display: 'inline-block',
          }}
        />
      ))}
    </div>
  );
}
