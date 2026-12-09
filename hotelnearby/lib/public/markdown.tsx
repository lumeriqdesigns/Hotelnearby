import type { ReactNode } from 'react';

type Heading = { id: string; text: string; level: number };

function slugify(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-').replace(/-+/g, '-');
}

function inlineMarkdown(source: string): ReactNode[] {
  const pattern = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g;
  const parts = source.split(pattern).filter(Boolean);
  return parts.map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**')) return <strong key={index}>{part.slice(2, -2)}</strong>;
    if (part.startsWith('*') && part.endsWith('*')) return <em key={index}>{part.slice(1, -1)}</em>;
    if (part.startsWith('`') && part.endsWith('`')) return <code key={index} className="rounded bg-mist px-1.5 py-0.5 text-[0.9em]">{part.slice(1, -1)}</code>;
    const link = part.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
    if (link) return <a key={index} href={link[2]} target="_blank" rel="noopener noreferrer" className="font-medium text-lagoon underline underline-offset-4">{link[1]}</a>;
    return part;
  });
}

export function getMarkdownHeadings(markdown: string): Heading[] {
  return markdown.split('\n').flatMap((line) => {
    const match = line.match(/^(#{2,3})\s+(.+)$/);
    if (!match) return [];
    const text = match[2].trim();
    return [{ id: slugify(text), text, level: match[1].length }];
  });
}

/** Small, safe Markdown renderer. It never injects HTML; raw HTML in legal copy is shown as text. */
export function SafeMarkdown({ content }: { content: string }) {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const blocks: ReactNode[] = [];
  let paragraph: string[] = [];
  let list: string[] = [];
  let listType: 'ul' | 'ol' | null = null;
  let code: string[] = [];
  let inCode = false;

  const flushParagraph = () => {
    if (paragraph.length) {
      blocks.push(<p key={`p-${blocks.length}`} className="my-4 leading-7 text-ink/75">{inlineMarkdown(paragraph.join(' '))}</p>);
      paragraph = [];
    }
  };
  const flushList = () => {
    if (!list.length || !listType) return;
    const Tag = listType;
    blocks.push(<Tag key={`list-${blocks.length}`} className={`${Tag === 'ol' ? 'list-decimal' : 'list-disc'} my-4 space-y-2 pl-6 text-ink/75`}>{list.map((item, index) => <li key={index} className="leading-7">{inlineMarkdown(item)}</li>)}</Tag>);
    list = [];
    listType = null;
  };

  for (const line of lines) {
    if (line.trim().startsWith('```')) {
      flushParagraph(); flushList();
      if (inCode) {
        blocks.push(<pre key={`code-${blocks.length}`} className="my-5 overflow-x-auto rounded-xl bg-[#0B1F1C] p-4 text-sm text-white"><code>{code.join('\n')}</code></pre>);
        code = []; inCode = false;
      } else inCode = true;
      continue;
    }
    if (inCode) { code.push(line); continue; }
    const trimmed = line.trim();
    if (!trimmed) { flushParagraph(); flushList(); continue; }
    const heading = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (heading) {
      flushParagraph(); flushList();
      const level = heading[1].length;
      const text = heading[2].trim();
      const id = slugify(text);
      if (level === 1) blocks.push(<h2 key={`h-${blocks.length}`} id={id} className="mb-3 mt-9 scroll-mt-24 font-display text-2xl font-semibold text-ink">{text}</h2>);
      else if (level === 2) blocks.push(<h2 key={`h-${blocks.length}`} id={id} className="mb-3 mt-9 scroll-mt-24 font-display text-2xl font-semibold text-ink">{text}</h2>);
      else blocks.push(<h3 key={`h-${blocks.length}`} id={id} className="mb-2 mt-6 scroll-mt-24 font-display text-xl font-semibold text-ink">{text}</h3>);
      continue;
    }
    const unordered = trimmed.match(/^[-*]\s+(.+)$/);
    const ordered = trimmed.match(/^\d+[.)]\s+(.+)$/);
    if (unordered || ordered) {
      flushParagraph();
      const nextType = unordered ? 'ul' : 'ol';
      if (listType && listType !== nextType) flushList();
      listType = nextType;
      list.push((unordered || ordered)![1]);
      continue;
    }
    if (trimmed.startsWith('> ')) {
      flushParagraph(); flushList();
      blocks.push(<blockquote key={`q-${blocks.length}`} className="my-5 border-l-2 border-lagoon pl-4 italic leading-7 text-ink/65">{inlineMarkdown(trimmed.slice(2))}</blockquote>);
      continue;
    }
    paragraph.push(trimmed);
  }
  flushParagraph(); flushList();
  if (inCode && code.length) blocks.push(<pre key={`code-${blocks.length}`} className="my-5 overflow-x-auto rounded-xl bg-[#0B1F1C] p-4 text-sm text-white"><code>{code.join('\n')}</code></pre>);
  return <div className="legal-content">{blocks}</div>;
}
