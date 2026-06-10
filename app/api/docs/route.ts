import { NextRequest, NextResponse } from 'next/server';
import { readFileSync, existsSync } from 'fs';
import { join } from 'path';

interface Section {
  title: string;
  content: string;
}

interface DocsResponse {
  title: string;
  sections: Section[];
  error?: string;
  debug?: string;
}

/**
 * 解析 Markdown 文件，按 ## 标题分割成章节
 */
function parseMdFile(filePath: string): DocsResponse {
  try {
    if (!existsSync(filePath)) {
      return {
        title: '错误',
        sections: [],
        error: `文件不存在: ${filePath}`,
      };
    }

    const content = readFileSync(filePath, 'utf-8');

    // 提取文件标题（第一行 # 标题）
    const titleMatch = content.match(/^#\s+(.+)/m);
    const title = titleMatch ? titleMatch[1] : '文档';

    // 按 \n## 分割成章节
    const parts = content.split(/\n##\s+/);
    const sections: Section[] = [];

    for (let i = 1; i < parts.length; i++) {
      const lines = parts[i].split('\n');
      const sectionTitle = lines[0].trim();

      // 获取章节内容
      let sectionContent = lines.slice(1).join('\n').trim();

      // 去掉 markdown 标记，只保留文本
      sectionContent = sectionContent
        .replace(/#{2,6}\s+/g, '')  // 移除 ### 等标题
        .replace(/\*\*(.+?)\*\*/g, '$1')  // 移除 **粗体**
        .replace(/`(.+?)`/g, '$1')  // 移除 `代码`
        .replace(/\[(.+?)\]\(.+?\)/g, '$1')  // 移除 [链接](url)
        .replace(/^[\s\-\|]+/gm, '')  // 移除行首空格和符号
        .split('\n')
        .slice(0, 12)  // 只取前12行
        .join('\n')
        .slice(0, 800);  // 限制长度

      sections.push({
        title: sectionTitle,
        content: sectionContent || '(无内容)',
      });
    }

    return { title, sections };
  } catch (error) {
    console.error(`解析文件失败:`, error);
    return {
      title: '错误',
      sections: [],
      error: error instanceof Error ? error.message : '无法读取文件',
    };
  }
}

/**
 * GET /api/docs?file=指标说明书
 * 返回指定文档的标题和章节列表
 */
export async function GET(req: NextRequest) {
  const fileName = req.nextUrl.searchParams.get('file');

  if (!fileName) {
    return NextResponse.json(
      { error: '缺少 file 参数' },
      { status: 400 }
    );
  }

  // 尝试在几个可能的位置查找 docs 目录
  const cwd = process.cwd();
  const possibleDocsDir = [
    join(cwd, 'docs'),              // cwd/docs
    join(cwd, '..', 'docs'),        // cwd/../docs
    join(cwd, '../..', 'docs'),     // cwd/../../docs
    'G:\\workspace\\Tushare\\docs', // Windows 绝对路径
  ];

  let docsPath = '';

  for (const dir of possibleDocsDir) {
    if (existsSync(dir)) {
      docsPath = dir;
      break;
    }
  }

  if (!docsPath) {
    return NextResponse.json(
      {
        error: 'docs 目录未找到',
        debug: `cwd=${cwd}, 尝试过: ${possibleDocsDir.join('; ')}`,
      },
      { status: 500 }
    );
  }

  const filePath = join(docsPath, `${fileName}.md`);

  // 安全检查：防止路径遍历攻击
  const normalizedFilePath = filePath.replace(/\\/g, '/');
  const normalizedDocsPath = docsPath.replace(/\\/g, '/');

  if (!normalizedFilePath.startsWith(normalizedDocsPath)) {
    return NextResponse.json(
      { error: '无效的文件路径' },
      { status: 403 }
    );
  }

  const result = parseMdFile(filePath);
  return NextResponse.json(result);
}
