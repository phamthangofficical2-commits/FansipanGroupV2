import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

function safeUrl(raw: string): string | null {
  const url = raw.trim();
  if (!url) return null;
  if (url.startsWith("/") && !url.startsWith("//")) return url;
  if (/^https?:\/\//i.test(url)) return url;
  return null;
}

function inline(text: string): ReactNode[] {
  const tokenRegex = /(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g;
  const parts = text.split(tokenRegex).filter(Boolean);

  return parts.map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={index}>{part.slice(2, -2)}</strong>;
    }

    const linkMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (linkMatch) {
      const href = safeUrl(linkMatch[2]);
      if (href) {
        const external = /^https?:\/\//i.test(href);
        return (
          <a
            key={index}
            href={href}
            target={external ? "_blank" : undefined}
            rel={external ? "noreferrer noopener" : undefined}
          >
            {linkMatch[1]}
          </a>
        );
      }
      return <span key={index}>{linkMatch[1]}</span>;
    }

    return <span key={index}>{part}</span>;
  });
}

function renderBlock(block: string, index: number) {
  const imageMatch = block.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
  if (imageMatch) {
    const src = safeUrl(imageMatch[2]);
    if (src) {
      const alt = imageMatch[1].trim();
      return (
        <figure key={index} className="my-8">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={alt} loading="lazy" />
          {alt ? (
            <figcaption className="mt-2 text-[0.875rem] text-muted">{alt}</figcaption>
          ) : null}
        </figure>
      );
    }
  }

  if (block.startsWith("### ")) {
    return <h3 key={index}>{inline(block.slice(4))}</h3>;
  }

  if (block.startsWith("## ")) {
    return <h2 key={index}>{inline(block.slice(3))}</h2>;
  }

  if (block.startsWith("> ")) {
    return <blockquote key={index}>{inline(block.slice(2))}</blockquote>;
  }

  const lines = block.split("\n").map((line) => line.trim());
  if (lines.length > 0 && lines.every((line) => line.startsWith("- "))) {
    return (
      <ul key={index}>
        {lines.map((line, itemIndex) => (
          <li key={itemIndex}>{inline(line.slice(2))}</li>
        ))}
      </ul>
    );
  }

  return (
    <p key={index}>
      {lines.map((line, lineIndex) => (
        <span key={lineIndex}>
          {lineIndex > 0 ? <br /> : null}
          {inline(line)}
        </span>
      ))}
    </p>
  );
}

export function RichText({
  content,
  className,
}: {
  content: string;
  className?: string;
}) {
  const blocks = content
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);

  return <div className={cn("prose-fsg", className)}>{blocks.map(renderBlock)}</div>;
}
