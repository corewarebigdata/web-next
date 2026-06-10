'use client';

import React from 'react';
import { Tag } from 'antd';
import { REGIME_COLOR, REGIME_LABEL } from '@/lib/constants';

export default function RegimeBadge({ regime }: { regime: string }) {
  return (
    <Tag color={REGIME_COLOR[regime] || '#888'} style={{ fontWeight: 700, fontSize: 13 }}>
      {REGIME_LABEL[regime] || regime}
    </Tag>
  );
}
