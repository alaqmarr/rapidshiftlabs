"use client";

import React, { useState, useMemo } from "react";
import { Copy, Check, ListTree, Info } from "lucide-react";

interface DocsMarkdownViewerProps {
  markdown: string;
}

interface TocItem {
  id: string;
  text: string;
  level: 2 | 3;
}

function slugifyHeading(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[`*_~]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/**
 * Parses inline markdown (`code`, **bold**, [link](href)) into high-contrast React nodes.
 */
function renderInlineMarkdown(text: string): React.ReactNode {
  if (!text) return null;

  const pattern = /(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g;
  const parts = text.split(pattern);

  return parts.map((part, idx) => {
    if (!part) return null;

    if (part.startsWith("`") && part.endsWith("`") && part.length >= 2) {
      const codeText = part.slice(1, -1);
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 mx-0.5 rounded-md font-mono text-[12px] font-semibold bg-[var(--bg-subtle)] text-[var(--accent-signal)] border border-[var(--border-hairline)]"
        >
          {codeText}
        </code>
      );
    }

    if (part.startsWith("**") && part.endsWith("**") && part.length >= 4) {
      const boldText = part.slice(2, -2);
      return (
        <strong key={idx} className="font-bold text-[var(--ink-primary)]">
          {renderInlineMarkdown(boldText)}
        </strong>
      );
    }

    const linkMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (linkMatch) {
      return (
        <a
          key={idx}
          href={linkMatch[2]}
          className="font-semibold text-[var(--accent-signal)] underline underline-offset-4 hover:text-[var(--accent-signal-hover)]"
        >
          {linkMatch[1]}
        </a>
      );
    }

    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export function DocsMarkdownViewer({ markdown }: DocsMarkdownViewerProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = (code: string, id: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(code);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    }
  };

  const { elements, toc } = useMemo(() => {
    const lines = markdown.split(/\r?\n/);
    const renderedElements: React.ReactNode[] = [];
    const tocItems: TocItem[] = [];
    let index = 0;

    let inCodeBlock = false;
    let codeBuffer: string[] = [];
    let codeLanguage = "";

    let inTable = false;
    let tableHeader: string[] = [];
    let tableRows: string[][] = [];

    let listItems: { ordered: boolean; items: string[] } | null = null;

    const flushList = () => {
      if (!listItems || listItems.items.length === 0) return;
      const isOrdered = listItems.ordered;
      const itemsToRender = [...listItems.items];
      listItems = null;

      if (isOrdered) {
        renderedElements.push(
          <ol key={`ol-${index}`} className="my-4 space-y-2.5 pl-1 list-none max-w-[68ch]">
            {itemsToRender.map((item, i) => (
              <li
                key={i}
                className="flex items-start gap-3 text-sm sm:text-[15px] text-[var(--ink-secondary)] leading-relaxed"
              >
                <span className="flex items-center justify-center w-5 h-5 rounded-full bg-[var(--accent-signal-soft)] text-[var(--accent-signal)] text-xs font-mono font-bold shrink-0 mt-0.5">
                  {i + 1}
                </span>
                <div className="flex-1 min-w-0 [overflow-wrap:anywhere]">{renderInlineMarkdown(item)}</div>
              </li>
            ))}
          </ol>,
        );
      } else {
        renderedElements.push(
          <ul
            key={`ul-${index}`}
            className="my-4 space-y-2 pl-5 list-disc marker:text-[var(--accent-signal)] max-w-[68ch]"
          >
            {itemsToRender.map((item, i) => (
              <li
                key={i}
                className="text-sm sm:text-[15px] text-[var(--ink-secondary)] leading-relaxed pl-1 [overflow-wrap:anywhere]"
              >
                {renderInlineMarkdown(item)}
              </li>
            ))}
          </ul>,
        );
      }
    };

    const flushTable = () => {
      if (inTable && tableHeader.length > 0) {
        renderedElements.push(
          <div
            key={`table-${index}`}
            className="my-6 overflow-x-auto scroll-contain rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]"
          >
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead className="bg-[var(--bg-subtle)]/70 text-[var(--ink-primary)] font-semibold border-b border-[var(--border-hairline)]">
                <tr>
                  {tableHeader.map((h, i) => (
                    <th key={i} className="px-4 py-3 whitespace-nowrap">
                      {renderInlineMarkdown(h.trim())}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {tableRows.map((row, rIdx) => (
                  <tr key={rIdx} className="hover:bg-[var(--bg-subtle)]/40 transition-colors">
                    {row.map((col, cIdx) => (
                      <td
                        key={cIdx}
                        className="px-4 py-3 text-[var(--ink-secondary)] align-top leading-relaxed"
                      >
                        {renderInlineMarkdown(col.trim())}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>,
        );
        inTable = false;
        tableHeader = [];
        tableRows = [];
      }
    };

    while (index < lines.length) {
      const line = lines[index];

      // Code blocks
      if (line.startsWith("```")) {
        flushList();
        flushTable();
        if (inCodeBlock) {
          const codeContent = codeBuffer.join("\n");
          const blockId = `code-${index}`;
          const langLabel = codeLanguage || "code";
          renderedElements.push(
            <div
              key={blockId}
              className="my-5 rounded-xl border border-[var(--border-hairline)] bg-[#0d0e12] text-zinc-100 overflow-hidden"
            >
              <div className="px-4 py-2 border-b border-zinc-800 bg-zinc-900/90 flex items-center justify-between text-xs font-mono text-zinc-400">
                <span className="text-[11px] font-semibold text-blue-400">{langLabel}</span>
                <button
                  type="button"
                  onClick={() => handleCopy(codeContent, blockId)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[11px] font-sans font-semibold transition-colors cursor-pointer"
                >
                  {copiedId === blockId ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="text-emerald-400">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Code</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="p-4 overflow-x-auto scroll-contain font-mono text-xs sm:text-[13px] leading-relaxed text-zinc-100">
                <code>{codeContent}</code>
              </pre>
            </div>,
          );
          inCodeBlock = false;
          codeBuffer = [];
          codeLanguage = "";
        } else {
          inCodeBlock = true;
          codeLanguage = line.slice(3).trim();
        }
        index++;
        continue;
      }

      if (inCodeBlock) {
        codeBuffer.push(line);
        index++;
        continue;
      }

      // Tables
      if (line.trim().startsWith("|") && line.trim().endsWith("|")) {
        flushList();
        const cols = line
          .trim()
          .slice(1, -1)
          .split("|")
          .map((c) => c.trim());

        if (cols.every((c) => /^[-:]+$/.test(c))) {
          index++;
          continue;
        }

        if (!inTable) {
          inTable = true;
          tableHeader = cols;
        } else {
          tableRows.push(cols);
        }
        index++;
        continue;
      } else {
        flushTable();
      }

      // Unordered list item
      if (line.startsWith("- ") || line.startsWith("* ")) {
        if (!listItems || listItems.ordered) {
          flushList();
          listItems = { ordered: false, items: [] };
        }
        listItems.items.push(line.slice(2).trim());
        index++;
        continue;
      }

      // Ordered list item (1. , 2. , etc.)
      const orderedMatch = line.match(/^\d+\.\s+(.*)$/);
      if (orderedMatch) {
        if (!listItems || !listItems.ordered) {
          flushList();
          listItems = { ordered: true, items: [] };
        }
        listItems.items.push(orderedMatch[1].trim());
        index++;
        continue;
      }

      flushList();

      // Horizontal Rule
      if (line.trim() === "---") {
        renderedElements.push(<hr key={`hr-${index}`} className="my-8 border-[var(--border-hairline)]" />);
        index++;
        continue;
      }

      // Top-level H1 (already shown in page header)
      if (line.startsWith("# ")) {
        index++;
        continue;
      }

      // H2
      if (line.startsWith("## ")) {
        const rawHeading = line.slice(3).trim();
        const id = slugifyHeading(rawHeading);
        tocItems.push({ id, text: rawHeading.replace(/`/g, ""), level: 2 });
        renderedElements.push(
          <h2
            id={id}
            key={`h2-${index}`}
            className="scroll-mt-28 text-xl sm:text-2xl font-bold tracking-tight text-[var(--ink-primary)] mt-10 mb-4 pb-2.5 border-b border-[var(--border-hairline)]"
          >
            {renderInlineMarkdown(rawHeading)}
          </h2>,
        );
        index++;
        continue;
      }

      // H3
      if (line.startsWith("### ")) {
        const rawHeading = line.slice(4).trim();
        const id = slugifyHeading(rawHeading);
        tocItems.push({ id, text: rawHeading.replace(/`/g, ""), level: 3 });
        renderedElements.push(
          <h3
            id={id}
            key={`h3-${index}`}
            className="scroll-mt-28 text-base sm:text-lg font-semibold tracking-tight text-[var(--ink-primary)] mt-7 mb-2.5"
          >
            {renderInlineMarkdown(rawHeading)}
          </h3>,
        );
        index++;
        continue;
      }

      // Blockquote / Callout
      if (line.startsWith("> ")) {
        renderedElements.push(
          <div
            key={`quote-${index}`}
            className="my-5 max-w-[68ch] flex items-start gap-3 p-4 rounded-xl border border-[var(--accent-signal)]/25 bg-[var(--accent-signal-soft)] text-xs sm:text-sm text-[var(--ink-primary)] leading-relaxed"
          >
            <Info className="w-4 h-4 text-[var(--accent-signal)] shrink-0 mt-0.5" />
            <div className="min-w-0 [overflow-wrap:anywhere]">{renderInlineMarkdown(line.slice(2).trim())}</div>
          </div>,
        );
        index++;
        continue;
      }

      // Standard Paragraph
      if (line.trim().length > 0) {
        renderedElements.push(
          <p
            key={`p-${index}`}
            className="my-3.5 max-w-[68ch] text-sm sm:text-[15px] text-[var(--ink-secondary)] leading-7 [overflow-wrap:anywhere]"
          >
            {renderInlineMarkdown(line)}
          </p>,
        );
      }

      index++;
    }

    flushList();
    flushTable();
    return { elements: renderedElements, toc: tocItems };
  }, [markdown, copiedId]);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
      {/* Main Readable Article Column */}
      <article className="xl:col-span-9 min-w-0 rsl-surface-card p-6 sm:p-8 lg:p-10">{elements}</article>

      {/* Right Sticky Table of Contents */}
      {toc.length > 0 && (
        <aside className="hidden xl:block xl:col-span-3 sticky top-28 space-y-3 rsl-surface-card p-5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ink-primary)] pb-2.5 border-b border-[var(--border-hairline)]">
            <ListTree className="w-3.5 h-3.5 text-[var(--accent-signal)] shrink-0" />
            <span>On This Page</span>
          </div>
          <nav className="space-y-1 text-xs">
            {toc.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                title={item.text}
                className={`block py-1 truncate transition-colors hover:text-[var(--accent-signal)] ${
                  item.level === 3
                    ? "pl-3 text-[var(--ink-muted)] text-[11px]"
                    : "font-medium text-[var(--ink-secondary)]"
                }`}
              >
                {item.text}
              </a>
            ))}
          </nav>
        </aside>
      )}
    </div>
  );
}
