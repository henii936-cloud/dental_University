import DOMPurify from "dompurify";
import { InlineMath, BlockMath } from "react-katex";
import "katex/dist/katex.min.css";
import { useState } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { ContentBlock } from "@/types/database";

interface Props {
  blocks?: ContentBlock[] | null;
  /** Fallback plain text when blocks are empty (for legacy questions) */
  fallbackText?: string | null;
  className?: string;
}

/**
 * Splits a string by inline math markers $...$ or \(...\) and renders KaTeX inline.
 * Block math: $$...$$ or \[...\] become BlockMath.
 */
function renderTextWithInlineMath(html: string, keyPrefix: string) {
  // First isolate block math, then inline
  const blockRegex = /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\])/g;
  const parts = html.split(blockRegex);

  return parts.map((part, i) => {
    const key = `${keyPrefix}-${i}`;
    if (part.startsWith("$$") && part.endsWith("$$")) {
      return <BlockMath key={key} math={part.slice(2, -2).trim()} />;
    }
    if (part.startsWith("\\[") && part.endsWith("\\]")) {
      return <BlockMath key={key} math={part.slice(2, -2).trim()} />;
    }
    // Now handle inline math within this text segment
    const inlineRegex = /(\$[^$\n]+?\$|\\\([\s\S]+?\\\))/g;
    const subParts = part.split(inlineRegex);
    return (
      <span key={key}>
        {subParts.map((sub, j) => {
          const sk = `${key}-${j}`;
          if (sub.startsWith("$") && sub.endsWith("$") && sub.length > 1) {
            try {
              return <InlineMath key={sk} math={sub.slice(1, -1)} />;
            } catch {
              return <span key={sk}>{sub}</span>;
            }
          }
          if (sub.startsWith("\\(") && sub.endsWith("\\)")) {
            try {
              return <InlineMath key={sk} math={sub.slice(2, -2)} />;
            } catch {
              return <span key={sk}>{sub}</span>;
            }
          }
          // Sanitize HTML and render
          const clean = DOMPurify.sanitize(sub, {
            ALLOWED_TAGS: ["p", "br", "strong", "em", "u", "ul", "ol", "li", "span", "b", "i"],
            ALLOWED_ATTR: [],
          });
          return <span key={sk} dangerouslySetInnerHTML={{ __html: clean }} />;
        })}
      </span>
    );
  });
}

export function RichContentRenderer({ blocks, fallbackText, className }: Props) {
  const [zoomedImage, setZoomedImage] = useState<string | null>(null);

  const validBlocks = Array.isArray(blocks) && blocks.length > 0 ? blocks : null;

  if (!validBlocks && fallbackText) {
    return (
      <div className={className}>
        {renderTextWithInlineMath(fallbackText, "fb")}
      </div>
    );
  }

  if (!validBlocks) return null;

  return (
    <>
      <div className={className}>
        {validBlocks.map((block, idx) => {
          if (block.type === "text") {
            return (
              <div key={idx} className="prose prose-sm dark:prose-invert max-w-none mb-2">
                {renderTextWithInlineMath(block.value, `b-${idx}`)}
              </div>
            );
          }
          if (block.type === "math") {
            return (
              <div key={idx} className="my-2">
                <BlockMath math={block.value} />
              </div>
            );
          }
          if (block.type === "image") {
            return (
              <button
                key={idx}
                type="button"
                onClick={() => setZoomedImage(block.value)}
                className="block my-2 hover:opacity-90 transition-opacity"
              >
                <img
                  src={block.value}
                  alt="Question content"
                  className="max-w-full max-h-80 rounded-lg border border-border"
                  loading="lazy"
                />
              </button>
            );
          }
          return null;
        })}
      </div>
      <Dialog open={!!zoomedImage} onOpenChange={() => setZoomedImage(null)}>
        <DialogContent className="max-w-4xl">
          {zoomedImage && (
            <img src={zoomedImage} alt="Zoomed" className="w-full h-auto rounded-lg" />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
