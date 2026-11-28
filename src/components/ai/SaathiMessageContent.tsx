import React from "react";
import { Lightbulb } from "lucide-react";
import { cn } from "@/lib/utils";

interface SaathiMessageContentProps {
  content: string;
}

type Block =
  | { type: "heading"; text: string; isTip: boolean }
  | { type: "paragraph"; text: string }
  | { type: "bullet-list"; items: string[] }
  | { type: "numbered-list"; items: string[] };

const TIP_HEADING_PATTERN = /^(quick\s*tip|farm\s*tip|pro\s*tip|tip|key\s*takeaway|important|note|next\s*step)/i;

/**
 * Safely renders inline **bold**, *italic*, and `code` spans as React nodes
 * without raw HTML injection or dangling asterisks.
 */
function renderInlineFormatting(text: string): React.ReactNode[] {
  // Normalize malformed triple-asterisk combos like ***Label:*** into **Label:**
  const normalized = text
    .replace(/\*\*\*([^*]+?)\*\*\*/g, "**$1**")
    .replace(/\*\*\*([^*]+?)\*\*/g, "**$1**");

  const nodes: React.ReactNode[] = [];
  const tokenRegex = /(\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = tokenRegex.exec(normalized)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(normalized.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      nodes.push(
        <strong key={keyIdx++} className="font-semibold text-foreground">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith("*") && token.endsWith("*")) {
      nodes.push(
        <em key={keyIdx++} className="italic text-foreground/90">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith("`") && token.endsWith("`")) {
      nodes.push(
        <code
          key={keyIdx++}
          className="px-1.5 py-0.5 rounded bg-muted font-mono text-[12px] text-foreground"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < normalized.length) {
    nodes.push(normalized.slice(lastIndex));
  }

  return nodes;
}

/**
 * Splits a bullet/numbered item into an optional leading bold label ("Label: ...")
 * and its body text for clean two-part scannability.
 */
function parseLabeledItem(rawItem: string): { label: string | null; rest: string } {
  const cleaned = rawItem
    .trim()
    .replace(/^\*{1,3}\s*/, (m) => (m.startsWith("**") ? "**" : ""))
    .trim();

  // Matches: **Label:** Rest  OR  **Label**: Rest
  const boldLabelMatch = cleaned.match(/^\*\*([^*]+?):?\*\*:?\s+(.+)$/);
  if (boldLabelMatch) {
    return {
      label: boldLabelMatch[1].replace(/:$/, "").trim(),
      rest: boldLabelMatch[2].trim(),
    };
  }

  return { label: null, rest: rawItem.trim() };
}

function parseBlocks(raw: string): Block[] {
  const lines = raw.replace(/\r\n/g, "\n").split("\n");
  const blocks: Block[] = [];

  let i = 0;
  while (i < lines.length) {
    const trimmed = lines[i].trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Markdown heading: #, ##, ###
    const headingMatch = trimmed.match(/^#{1,4}\s+(.+)$/);
    if (headingMatch) {
      const headingText = headingMatch[1].replace(/\*\*/g, "").trim();
      blocks.push({
        type: "heading",
        text: headingText,
        isTip: TIP_HEADING_PATTERN.test(headingText),
      });
      i += 1;
      continue;
    }

    // Bullet item: -, *, •, or accidental **Text:** line starting with * **
    const isBulletLine = (line: string) =>
      /^([-•]|\*(?!\*))\s+/.test(line) || /^\*\s+\*\*/.test(line) || /^\*\*\*[^*]/.test(line);

    if (isBulletLine(trimmed)) {
      const items: string[] = [];
      while (i < lines.length) {
        const cur = lines[i].trim();
        if (!cur) break;
        if (isBulletLine(cur)) {
          const stripped = cur
            .replace(/^[-•]\s+/, "")
            .replace(/^\*\s+/, "")
            .replace(/^\*\*\*/, "**");
          items.push(stripped);
          i += 1;
        } else if (!/^#{1,4}\s+/.test(cur) && !/^\d+[.)]\s+/.test(cur) && items.length > 0) {
          // Continuation line of previous bullet
          items[items.length - 1] = `${items[items.length - 1]} ${cur}`;
          i += 1;
        } else {
          break;
        }
      }
      if (items.length > 0) {
        blocks.push({ type: "bullet-list", items });
      }
      continue;
    }

    // Numbered list: 1. Item  or  1) Item
    if (/^\d+[.)]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length) {
        const cur = lines[i].trim();
        if (!cur) break;
        const numMatch = cur.match(/^\d+[.)]\s+(.+)$/);
        if (numMatch) {
          items.push(numMatch[1].trim());
          i += 1;
        } else if (!/^#{1,4}\s+/.test(cur) && !isBulletLine(cur) && items.length > 0) {
          items[items.length - 1] = `${items[items.length - 1]} ${cur}`;
          i += 1;
        } else {
          break;
        }
      }
      if (items.length > 0) {
        blocks.push({ type: "numbered-list", items });
      }
      continue;
    }

    // Standalone bold subheading line like **Organic Treatment:**
    const standaloneHeader = trimmed.match(/^\*\*([^*]{3,60}?)\*\*:?$/);
    if (standaloneHeader) {
      const headingText = standaloneHeader[1].replace(/:$/, "").trim();
      blocks.push({
        type: "heading",
        text: headingText,
        isTip: TIP_HEADING_PATTERN.test(headingText),
      });
      i += 1;
      continue;
    }

    // Standard paragraph
    const paraLines: string[] = [];
    while (i < lines.length) {
      const cur = lines[i].trim();
      if (
        !cur ||
        /^#{1,4}\s+/.test(cur) ||
        isBulletLine(cur) ||
        /^\d+[.)]\s+/.test(cur) ||
        /^\*\*[^*]{3,60}?\*\*:?$/.test(cur)
      ) {
        break;
      }
      paraLines.push(cur);
      i += 1;
    }
    if (paraLines.length > 0) {
      blocks.push({ type: "paragraph", text: paraLines.join(" ") });
    }
  }

  return blocks;
}

export const SaathiMessageContent: React.FC<SaathiMessageContentProps> = ({ content }) => {
  const blocks = parseBlocks(content);

  // Group a trailing tip heading + its immediate body into a distinct callout box
  const renderedElements: React.ReactNode[] = [];
  for (let idx = 0; idx < blocks.length; idx++) {
    const block = blocks[idx];

    if (block.type === "heading" && block.isTip) {
      const nextBlock = blocks[idx + 1];
      renderedElements.push(
        <div
          key={`tip-${idx}`}
          className="rounded-lg border border-primary/25 bg-primary/[0.08] px-3.5 py-3 space-y-1.5"
        >
          <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
            <Lightbulb className="h-3.5 w-3.5 shrink-0" />
            <span>{block.text}</span>
          </div>
          {nextBlock && nextBlock.type === "paragraph" && (
            <p className="text-[13.5px] leading-relaxed text-foreground/90">
              {renderInlineFormatting(nextBlock.text)}
            </p>
          )}
          {nextBlock && nextBlock.type === "bullet-list" && (
            <ul className="space-y-1 text-[13.5px] leading-relaxed text-foreground/90">
              {nextBlock.items.map((item, itemIdx) => {
                const { label, rest } = parseLabeledItem(item);
                return (
                  <li key={itemIdx} className="flex items-start gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-primary shrink-0 mt-2" />
                    <span>
                      {label && <strong className="font-semibold text-foreground">{label}: </strong>}
                      {renderInlineFormatting(rest)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      );
      if (nextBlock && (nextBlock.type === "paragraph" || nextBlock.type === "bullet-list")) {
        idx += 1;
      }
      continue;
    }

    if (block.type === "heading") {
      renderedElements.push(
        <h4
          key={`h-${idx}`}
          className={cn(
            "font-display text-sm font-semibold text-foreground tracking-tight border-b border-border/60 pb-1",
            idx > 0 && "pt-2"
          )}
        >
          {block.text}
        </h4>
      );
      continue;
    }

    if (block.type === "paragraph") {
      renderedElements.push(
        <p key={`p-${idx}`} className="text-[13.5px] leading-relaxed text-foreground/90">
          {renderInlineFormatting(block.text)}
        </p>
      );
      continue;
    }

    if (block.type === "bullet-list") {
      renderedElements.push(
        <ul key={`ul-${idx}`} className="space-y-2">
          {block.items.map((item, itemIdx) => {
            const { label, rest } = parseLabeledItem(item);
            return (
              <li
                key={itemIdx}
                className="flex items-start gap-2.5 text-[13.5px] leading-relaxed text-foreground/90"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-primary shrink-0 mt-[8px]" />
                <div className="min-w-0 flex-1">
                  {label ? (
                    <>
                      <span className="font-semibold text-foreground">{label}: </span>
                      <span>{renderInlineFormatting(rest)}</span>
                    </>
                  ) : (
                    renderInlineFormatting(rest)
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      );
      continue;
    }

    if (block.type === "numbered-list") {
      renderedElements.push(
        <ol key={`ol-${idx}`} className="space-y-2">
          {block.items.map((item, itemIdx) => {
            const { label, rest } = parseLabeledItem(item);
            return (
              <li
                key={itemIdx}
                className="flex items-start gap-2.5 text-[13.5px] leading-relaxed text-foreground/90"
              >
                <span className="font-mono text-[11px] font-semibold text-primary bg-primary/12 border border-primary/20 h-5 w-5 rounded flex items-center justify-center shrink-0 mt-0.5 tabular-data">
                  {itemIdx + 1}
                </span>
                <div className="min-w-0 flex-1">
                  {label ? (
                    <>
                      <span className="font-semibold text-foreground">{label}: </span>
                      <span>{renderInlineFormatting(rest)}</span>
                    </>
                  ) : (
                    renderInlineFormatting(rest)
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      );
    }
  }

  return <div className="space-y-2.5">{renderedElements}</div>;
};
