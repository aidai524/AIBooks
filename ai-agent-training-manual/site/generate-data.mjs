import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));

const chapters = [
  ["intro", "导言", "chapters/00-导言.md", "序"],
  ["ch01", "第 1 章", "chapters/01-从聊天到Agent.md", "基础观念"],
  ["ch02", "第 2 章", "chapters/02-提示工程不是咒语.md", "基础观念"],
  ["ch03", "第 3 章", "chapters/03-上下文是AI能力的燃料.md", "基础观念"],
  ["ch04", "第 4 章", "chapters/04-ClaudeCode与Codex类工具入门.md", "实操入门"],
  ["ch05", "第 5 章", "chapters/05-Agent工作流.md", "实操入门"],
  ["ch06", "第 6 章", "chapters/06-安全使用Agent.md", "实操入门"],
  ["ch07", "第 7 章", "chapters/07-项目记忆.md", "沉淀复用"],
  ["ch08", "第 8 章", "chapters/08-Skills封装能力.md", "沉淀复用"],
  ["ch09", "第 9 章", "chapters/09-模板库.md", "沉淀复用"],
  ["ch10", "第 10 章", "chapters/10-MCP连接外部世界.md", "外部连接"],
  ["ch11", "第 11 章", "chapters/11-工具设计.md", "外部连接"],
  ["ch12", "第 12 章", "chapters/12-数据与知识库.md", "外部连接"],
  ["ch13", "第 13 章", "chapters/13-例程.md", "自动化编排"],
  ["ch14", "第 14 章", "chapters/14-Hooks.md", "自动化编排"],
  ["ch15", "第 15 章", "chapters/15-Subagents.md", "自动化编排"],
  ["ch16", "第 16 章", "chapters/16-多Agent编排.md", "自动化编排"],
  ["ch17", "第 17 章", "chapters/17-项目一个人学习Agent.md", "真实项目"],
  ["ch18", "第 18 章", "chapters/18-项目二内容生产Agent.md", "真实项目"],
  ["ch19", "第 19 章", "chapters/19-项目三代码审查Agent.md", "真实项目"],
  ["ch20", "第 20 章", "chapters/20-项目四市场调研Agent.md", "真实项目"],
  ["ch21", "第 21 章", "chapters/21-项目五团队自动化助理.md", "真实项目"],
  ["outro", "结语", "chapters/99-结语.md", "收束"],
  ["glossary", "附录 A", "附录A-术语表.md", "附录"],
  ["teacher", "附录 B", "附录B-讲师指南.md", "附录"],
  ["project", "附录 C", "附录C-结课项目与评分表.md", "附录"],
];

const data = chapters.map(([id, eyebrow, file, part], index) => {
  const markdown = readFileSync(join(root, file), "utf8");
  const title = markdown.match(/^#\s+(.+)$/m)?.[1] || eyebrow;
  const headings = [...markdown.matchAll(/^##\s+(.+)$/gm)].map((m) => m[1]);
  const words = markdown.replace(/```[\s\S]*?```/g, "").replace(/[#>*`\-\|\[\]()]/g, "").trim().length;
  const minutes = Math.max(2, Math.round(words / 650));
  return { id, index, part, eyebrow, title, file, minutes, headings, markdown };
});

const payload = `window.BOOK_DATA = ${JSON.stringify(data)};\n`;
writeFileSync(join(root, "site/assets/book-data.js"), payload, "utf8");
