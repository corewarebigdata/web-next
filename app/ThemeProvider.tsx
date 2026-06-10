'use client';

import React from 'react';
import { ConfigProvider, theme, Layout } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import AppSidebar from '@/components/layout/AppSidebar';

const { Content } = Layout;

export default function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <ConfigProvider
      locale={zhCN}
      theme={{
        algorithm: theme.darkAlgorithm,
        token: {
          colorBgBase: '#141414',
          colorBgContainer: '#1a1a2a',
          colorBgElevated: '#1e1e30',
          colorPrimary: '#2196f3',
          colorBorder: '#2a2a3a',
          borderRadius: 8,
          fontSize: 13,
        },
      }}
    >
      <Layout style={{ minHeight: '100vh' }}>
        <AppSidebar />
        <Layout style={{ marginLeft: 200 }}>
          <Content style={{ padding: '20px 24px', minHeight: '100vh' }}>
            {children}
          </Content>
        </Layout>
      </Layout>
    </ConfigProvider>
  );
}
