'use client';

import React from 'react';
import { Tag } from 'antd';

export default function RiskTag({ score, regime, maBull }: { score: number; regime: string; maBull: number }) {
  let level = '中风险';
  let color = '#ff9800';
  if (regime === 'RISK' || score < 2) {
    level = '高风险';
    color = '#f44336';
  } else if (score >= 3.5 && maBull >= 3 && regime !== 'RISK') {
    level = '低风险';
    color = '#4caf50';
  }
  return <Tag color={color} style={{ fontWeight: 600 }}>{level}</Tag>;
}
