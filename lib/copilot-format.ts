/**
 * Minimal Markdown for Copilot answers: paragraphs with line breaks, headings, bullet and
 * numbered lists, bold and inline code. It returns plain data that the panel renders as
 * React elements, so model output is never interpreted as HTML.
 */

export type Inline = { text: string; bold?: boolean; code?: boolean };

export type Block =
  | { type: "paragraph"; lines: Inline[][] }
  | { type: "heading"; content: Inline[] }
  | { type: "list"; ordered: boolean; start: number; items: Inline[][] };

const INLINE = /\*\*(\S(?:.*?\S)?)\*\*|`([^`]+)`/g;

export function parseInline(text: string): Inline[] {
  const parts: Inline[] = [];
  let last = 0;
  for (const match of text.matchAll(INLINE)) {
    const index = match.index ?? 0;
    if (index > last) parts.push({ text: text.slice(last, index) });
    parts.push(match[2] !== undefined ? { text: match[2], code: true } : { text: match[1], bold: true });
    last = index + match[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts;
}

type OpenList = { ordered: boolean; start: number; items: Inline[][] };

export function parseCopilotText(source: string): Block[] {
  const blocks: Block[] = [];
  let paragraph: Inline[][] = [];
  let list: OpenList | null = null;
  let blankSinceList = false;

  const flushParagraph = () => {
    if (paragraph.length) blocks.push({ type: "paragraph", lines: paragraph });
    paragraph = [];
  };
  const flushList = () => {
    if (list) blocks.push({ type: "list", ...list });
    list = null;
    blankSinceList = false;
  };

  for (const raw of source.replace(/\r\n?/g, "\n").split("\n")) {
    const line = raw.trimEnd();
    if (!line.trim()) {
      flushParagraph();
      if (list) blankSinceList = true;
      continue;
    }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
      flushParagraph();
      flushList();
      continue;
    }
    const heading = /^\s*#{1,6}\s+(.*)$/.exec(line);
    if (heading) {
      flushParagraph();
      flushList();
      blocks.push({ type: "heading", content: parseInline(heading[1]) });
      continue;
    }
    const bullet = /^\s*[-*•]\s+(.*)$/.exec(line);
    const numbered = bullet ? null : /^\s*(\d+)[.)]\s+(.*)$/.exec(line);
    if (bullet || numbered) {
      const ordered = Boolean(numbered);
      flushParagraph();
      if (list && list.ordered !== ordered) flushList();
      if (!list) list = { ordered, start: numbered ? Number(numbered[1]) : 1, items: [] };
      list.items.push(parseInline(bullet ? bullet[1] : numbered![2]));
      blankSinceList = false;
      continue;
    }
    if (list && !blankSinceList && /^\s{2,}\S/.test(raw)) {
      list.items[list.items.length - 1].push({ text: " " }, ...parseInline(line.trim()));
      continue;
    }
    flushList();
    paragraph.push(parseInline(line));
  }
  flushParagraph();
  flushList();
  return blocks;
}
