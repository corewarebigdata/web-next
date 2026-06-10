'use client';

import React, { useState, useEffect } from 'react';
import { Typography, Card, Spin, Tabs, Table, Collapse, Empty, Alert } from 'antd';
import ReactECharts from 'echarts-for-react';
import {
  LINEAGE_NODES,
  LINEAGE_EDGES,
  LINEAGE_TABLE_DETAILS,
  LAYER_COLORS,
} from '@/lib/lineage-data';

const { Title, Text, Paragraph } = Typography;

interface DocsSection {
  title: string;
  content: string;
}

interface DocsFile {
  title: string;
  sections: DocsSection[];
  error?: string;
}

export default function DocsPage() {
  const [mainTab, setMainTab] = useState<string>('lineage');
  const [docsFiles, setDocsFiles] = useState<Record<string, DocsFile>>({});
  const [docsLoading, setDocsLoading] = useState<boolean>(false);

  // 获取文档内容
  useEffect(() => {
    const fetchDocs = async () => {
      setDocsLoading(true);
      const fileNames = ['指标说明书', '操作手册', '邮件告警配置指南'];
      const results: Record<string, DocsFile> = {};

      for (const fileName of fileNames) {
        try {
          // 构建 URL，确保中文正确编码
          const url = new URL('/api/docs', window.location.origin);
          url.searchParams.append('file', fileName);

          const res = await fetch(url.toString());
          const data = await res.json();
          results[fileName] = data;
        } catch (error) {
          console.error(`加载文档 ${fileName} 失败:`, error);
          results[fileName] = {
            title: fileName,
            sections: [],
            error: '加载失败',
          };
        }
      }

      setDocsFiles(results);
      setDocsLoading(false);
    };

    fetchDocs();
  }, []);

  // ECharts Graph 配置
  const getLineageChartOption = () => {
    const categories = [
      { name: 'Tushare API', itemStyle: { color: LAYER_COLORS.api } },
      { name: 'ODS 原始数据层', itemStyle: { color: LAYER_COLORS.ods } },
      { name: 'DIM/DWD 细节层', itemStyle: { color: LAYER_COLORS.dwd } },
      { name: 'ADS 应用层', itemStyle: { color: LAYER_COLORS.ads } },
      { name: '因子/组合', itemStyle: { color: LAYER_COLORS.factor } },
    ];

    const nodes = LINEAGE_NODES.map((node) => ({
      id: node.id,
      name: node.name,
      x: node.x,
      y: node.y,
      symbolSize: node.rows ? 55 : 50,  // 增大节点大小
      category: getCategoryIndex(node.layer),
      itemStyle: {
        color: LAYER_COLORS[node.layer],
        borderColor: '#fff',
        borderWidth: 2,
      },
    }));

    const edges = LINEAGE_EDGES.map((edge) => ({
      source: edge.source,
      target: edge.target,
      lineStyle: {
        color: 'rgba(150, 150, 150, 0.5)',  // 更亮的颜色，更高的透明度
        width: 2.5,  // 加粗线条
      },
    }));

    return {
      title: {
        text: '数据血缘关系（可拖拽、滚轮缩放）',
        left: 'center',
        textStyle: { color: '#eee', fontSize: 16, fontWeight: 'bold' },
      },
      backgroundColor: 'transparent',
      tooltip: {
        backgroundColor: 'rgba(0, 0, 0, 0.8)',
        borderColor: '#666',
        textStyle: { color: '#fff' },
        formatter: (params: any) => {
          if (params.dataType === 'node') {
            const node = LINEAGE_NODES.find((n) => n.id === params.data.id);
            if (!node) return params.data.name;
            return `
              <div style="font-size: 13px; line-height: 1.8;">
                <strong style="color: #4fc3f7; font-size: 14px;">${node.name}</strong><br/>
                ${node.layer === 'api' ? '<span style="color: #81c784;">数据源</span>' : '<span style="color: #81c784;">表名</span>'}: ${node.name}<br/>
                ${node.rows ? `<span style="color: #ffd54f;">行数: ${node.rows}</span><br/>` : ''}
                ${node.updateMode ? `<span style="color: #ff9800;">更新: ${node.updateMode}</span>` : ''}
              </div>
            `;
          }
          return params.name;
        },
      },
      categories,
      series: [
        {
          type: 'graph',
          layout: 'none',
          roam: true,
          focusNodeAdjacency: true,
          edgeSymbol: ['none', 'arrow'],
          edgeSymbolSize: [0, 18],  // 增大箭头
          nodeScaleRule: 'logarithmic',
          nodes,
          links: edges,
          lineStyle: {
            opacity: 0.5,
            curveness: 0.15,
            type: 'solid',
          },
          label: {
            show: true,
            formatter: (params: any) => {
              const text = params.name;
              // 不换行，直接显示
              return text.replace(/\n/g, ' ');
            },
            fontSize: 14,  // 增大字体
            fontWeight: 500,
            color: '#fff',
            backgroundColor: {
              image: 'none',
              borderColor: 'transparent',
            },
            shadowColor: 'rgba(0, 0, 0, 0.5)',
            shadowBlur: 5,
            shadowOffsetY: 2,
          },
          itemStyle: {
            borderColor: '#fff',
            borderWidth: 2,
          },
          emphasis: {
            focus: 'adjacency',
            lineStyle: {
              width: 3,
              color: '#4fc3f7',
              opacity: 0.8,
            },
            itemStyle: {
              borderColor: '#4fc3f7',
              borderWidth: 3,
              shadowColor: '#4fc3f7',
              shadowBlur: 10,
            },
            label: {
              fontSize: 16,
              fontWeight: 'bold',
            },
          },
        },
      ],
    };
  };

  // 表格列定义
  const tableColumns = [
    {
      title: '表名',
      dataIndex: 'tableName',
      key: 'tableName',
      width: 180,
      render: (text: string) => <Text code>{text}</Text>,
    },
    {
      title: '层级',
      dataIndex: 'layer',
      key: 'layer',
      width: 120,
    },
    {
      title: '上游数据源',
      dataIndex: 'upstream',
      key: 'upstream',
      width: 200,
      render: (text: string) => <Text style={{ fontSize: 12 }}>{text}</Text>,
    },
    {
      title: '说明',
      dataIndex: 'description',
      key: 'description',
      render: (text: string) => <Text style={{ fontSize: 12 }}>{text}</Text>,
    },
    {
      title: '行数',
      dataIndex: 'rows',
      key: 'rows',
      width: 100,
      render: (text: string) => <Text strong>{text}</Text>,
    },
    {
      title: '更新模式',
      dataIndex: 'updateMode',
      key: 'updateMode',
      width: 140,
      render: (text: string) => <Text type="secondary">{text}</Text>,
    },
  ];

  return (
    <div style={{ padding: '20px 24px' }}>
      <Title level={3}>数据文档与血缘</Title>

      <Tabs
        activeKey={mainTab}
        onChange={setMainTab}
        items={[
          {
            key: 'lineage',
            label: '📊 数据血缘',
            children: <LineageTab chartOption={getLineageChartOption()} tableColumns={tableColumns} />,
          },
          {
            key: 'docs',
            label: '📚 知识库',
            children: <DocsTab docsFiles={docsFiles} loading={docsLoading} />,
          },
        ]}
      />
    </div>
  );
}

/**
 * Tab 1: 数据血缘
 */
function LineageTab({ chartOption, tableColumns }: any) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* 血缘图 */}
      <Card
        title="全链路数据血缘图"
        style={{ background: '#1e1e30' }}
      >
        <ReactECharts
          option={chartOption}
          style={{ height: 800, width: '100%' }}
          opts={{ renderer: 'canvas' }}
        />
        <div style={{ marginTop: 16, padding: '10px 16px', background: '#252535', borderRadius: 4, fontSize: 12, color: '#aaa' }}>
          <strong style={{ color: '#4fc3f7' }}>💡 使用提示：</strong>
          <ul style={{ margin: '8px 0 0 16px', paddingLeft: 0 }}>
            <li>🖱️ <strong>拖拽节点</strong> - 鼠标按住并拖动调整位置</li>
            <li>🔍 <strong>缩放</strong> - 鼠标滚轮或触控板缩放 / 点击节点查看详情</li>
            <li>✨ <strong>高亮相关</strong> - 点击或悬停节点，相关数据流会高亮显示</li>
          </ul>
        </div>
      </Card>

      {/* 详情表格 */}
      <Card title="表详情" style={{ background: '#1e1e30' }}>
        <Table
          columns={tableColumns}
          dataSource={LINEAGE_TABLE_DETAILS.map((item) => ({ ...item, key: item.id }))}
          pagination={{ pageSize: 5, showSizeChanger: true, showTotal: (total) => `共 ${total} 条` }}
          size="small"
          style={{ background: '#141414' }}
        />
      </Card>

      {/* 说明 */}
      <Alert
        message="说明"
        description="血缘图展示了从 Tushare API 到最终投资决策的完整数据流向。点击节点可查看详情，支持拖拽移动和滚轮缩放。"
        type="info"
        showIcon
      />
    </div>
  );
}

/**
 * Tab 2: 知识库文档
 */
function DocsTab({ docsFiles, loading }: any) {
  if (loading) {
    return <Spin size="large" style={{ marginTop: 100 }} />;
  }

  const docNames = ['指标说明书', '操作手册', '邮件告警配置指南'];

  return (
    <Tabs
      tabPosition="left"
      items={docNames.map((docName) => ({
        key: docName,
        label: docName,
        children: <DocContent doc={docsFiles[docName]} />,
      }))}
    />
  );
}

/**
 * 单个文档内容展示
 */
function DocContent({ doc }: { doc: DocsFile }) {
  if (!doc) {
    return <Empty description="文档未找到" />;
  }

  if (doc.error) {
    return (
      <Alert
        message="加载失败"
        description={doc.error}
        type="error"
        showIcon
      />
    );
  }

  if (!doc.sections || doc.sections.length === 0) {
    return <Empty description="无章节内容" />;
  }

  const collapseItems = doc.sections.map((section: DocsSection, idx: number) => ({
    key: idx.toString(),
    label: <span style={{ fontSize: 13, fontWeight: 500 }}>{section.title}</span>,
    children: (
      <Paragraph
        style={{
          whiteSpace: 'pre-wrap',
          wordWrap: 'break-word',
          fontSize: 12,
          color: '#aaa',
        }}
      >
        {section.content}
      </Paragraph>
    ),
  }));

  return (
    <Card style={{ background: '#1e1e30', borderRadius: 4 }}>
      <Collapse items={collapseItems} accordion />
    </Card>
  );
}

/**
 * 根据层级返回分类索引
 */
function getCategoryIndex(layer: string): number {
  const categoryMap: Record<string, number> = {
    api: 0,
    ods: 1,
    dim: 2,
    dwd: 2,
    ads: 3,
    factor: 4,
  };
  return categoryMap[layer] ?? 0;
}
