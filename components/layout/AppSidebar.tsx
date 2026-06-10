'use client';

import React from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Layout, Menu } from 'antd';
import {
  ApartmentOutlined,
  AppstoreOutlined,
  CalculatorOutlined,
  ClockCircleOutlined,
  DashboardOutlined,
  DatabaseOutlined,
  FundProjectionScreenOutlined,
  GlobalOutlined,
  LineChartOutlined,
  ReloadOutlined,
} from '@ant-design/icons';

const { Sider } = Layout;

const menuItems = [
  { key: '/dashboard', icon: <DashboardOutlined />, label: '量化决策台' },
  { key: '/macro_state', icon: <LineChartOutlined />, label: '宏观状态机' },
  { key: '/market', icon: <GlobalOutlined />, label: '市场环境' },
  { key: '/sector-report', icon: <AppstoreOutlined />, label: '板块强弱日报' },
  { key: '/tech-valuation', icon: <FundProjectionScreenOutlined />, label: '科技股估值体系' },
  { key: '/fund-consistency', icon: <ApartmentOutlined />, label: '顶底一致性确认' },
  { key: '/factor', icon: <CalculatorOutlined />, label: '因子计算' },
  { key: '/data', icon: <DatabaseOutlined />, label: '数据管理' },
  { key: '/etl-rerun', icon: <ReloadOutlined />, label: 'ETL Rerun' },
  { key: '/scheduler', icon: <ClockCircleOutlined />, label: '调度管理' },
];

export default function AppSidebar() {
  const pathname = usePathname();
  const router = useRouter();

  return (
    <Sider
      width={200}
      style={{
        background: '#1a1a2e',
        borderRight: '1px solid #2a2a3a',
        height: '100vh',
        position: 'fixed',
        left: 0,
        top: 0,
        overflow: 'auto',
      }}
    >
      <div
        style={{
          height: 56,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          borderBottom: '1px solid #2a2a3a',
        }}
      >
        <span style={{ color: '#eee', fontSize: 16, fontWeight: 700, letterSpacing: 1 }}>
          A股分析系统
        </span>
      </div>
      <Menu
        theme="dark"
        mode="inline"
        selectedKeys={[pathname]}
        items={menuItems}
        onClick={({ key }) => router.push(key)}
        style={{ background: 'transparent', borderRight: 'none', marginTop: 8 }}
      />
      <div
        style={{
          position: 'absolute',
          bottom: 16,
          left: 0,
          right: 0,
          textAlign: 'center',
          fontSize: 11,
          color: '#555',
        }}
      >
        v4.0 - Next.js + Ant Design
      </div>
    </Sider>
  );
}
