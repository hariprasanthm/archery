import { Fragment, type ReactNode } from 'react';
import { Link } from 'react-router-dom';

/**
 * Minimal, safe Markdown renderer for lesson and mentor text: paragraphs, "- " lists,
 * "1. " lists, **bold**, _italic_/*italic*, `code`, [links](url) and bare URLs.
 * Builds React elements only — no HTML injection.
 */
function inline(text: string, keyBase: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)\s]+\)|https?:\/\/[^\s)]+|_[^_]+_|\*[^*]+\*)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const tok = m[0];
    const k = `${keyBase}-${i++}`;
    if (tok.startsWith('**')) out.push(<strong key={k}>{tok.slice(2, -2)}</strong>);
    else if (tok.startsWith('`')) out.push(<code key={k}>{tok.slice(1, -1)}</code>);
    else if (tok.startsWith('[')) {
      const [, label, href] = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(tok)!;
      out.push(<SmartLink key={k} href={href}>{label}</SmartLink>);
    } else if (tok.startsWith('http')) out.push(<SmartLink key={k} href={tok}>{tok.replace(/^https?:\/\//, '')}</SmartLink>);
    else out.push(<em key={k}>{tok.slice(1, -1)}</em>);
    last = m.index + tok.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function SmartLink({ href, children }: { href: string; children: ReactNode }) {
  if (href.startsWith('/')) return <Link to={href}>{children}</Link>;
  if (!/^https?:\/\//.test(href)) return <>{children}</>;
  return <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>;
}

export function Markdown({ text, className = '' }: { text: string; className?: string }) {
  const blocks = text.replace(/\r/g, '').split(/\n{2,}/);
  return (
    <div className={`prose-av ${className}`}>
      {blocks.map((block, bi) => {
        const lines = block.split('\n');
        const isUl = lines.every((l) => /^\s*[-•]\s+/.test(l) || !l.trim());
        const isOl = lines.every((l) => /^\s*\d+\.\s+/.test(l) || !l.trim());
        if (isUl) return <ul key={bi}>{lines.filter((l) => l.trim()).map((l, li) => <li key={li}>{inline(l.replace(/^\s*[-•]\s+/, ''), `${bi}-${li}`)}</li>)}</ul>;
        if (isOl) return <ol key={bi}>{lines.filter((l) => l.trim()).map((l, li) => <li key={li} className="pl-1">{inline(l.replace(/^\s*\d+\.\s+/, ''), `${bi}-${li}`)}</li>)}</ol>;
        // paragraph possibly followed by a list
        const firstList = lines.findIndex((l) => /^\s*[-•]\s+/.test(l));
        if (firstList > 0) {
          return (
            <Fragment key={bi}>
              <p>{lines.slice(0, firstList).map((l, li) => <Fragment key={li}>{li > 0 && <br />}{inline(l, `${bi}-p${li}`)}</Fragment>)}</p>
              <ul>{lines.slice(firstList).filter((l) => l.trim()).map((l, li) => <li key={li}>{inline(l.replace(/^\s*[-•]\s+/, ''), `${bi}-l${li}`)}</li>)}</ul>
            </Fragment>
          );
        }
        return <p key={bi}>{lines.map((l, li) => <Fragment key={li}>{li > 0 && <br />}{inline(l, `${bi}-${li}`)}</Fragment>)}</p>;
      })}
    </div>
  );
}
