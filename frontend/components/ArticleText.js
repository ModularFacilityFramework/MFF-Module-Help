// Draws an article's text: the small Markdown set help files use (headings,
// paragraphs, lists, tables, code, bold, italic, http links). It builds React
// elements only, so any HTML in the text shows as plain text.
import React from 'react';

const INLINE = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*\s][^*]*\*|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g;

function inline(text) {
  return text.split(INLINE).map((part, i) => {
    if (i % 2 === 0) return part;
    if (part[0] === '`') return <code key={i}>{part.slice(1, -1)}</code>;
    if (part.startsWith('**')) return <strong key={i}>{part.slice(2, -2)}</strong>;
    if (part[0] === '*') return <em key={i}>{part.slice(1, -1)}</em>;
    const [, label, href] = part.match(/^\[([^\]]+)\]\((.+)\)$/);
    return <a key={i} href={href} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--brand)' }}>{label}</a>;
  });
}

const LIST_ITEM = /^\s*([-*]|\d+\.)\s+/;
const HEADING = /^(#{1,4})\s+(.*?)(\s*\{#[a-z0-9-]+\})?\s*$/;
const cells = line => line.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());
const cellStyle = { border: '1px solid var(--line)', padding: '4px 8px', textAlign: 'left' };

function blocks(text) {
  const lines = text.split('\n');
  const out = [];
  let i = 0;
  const take = test => {
    const taken = [];
    while (i < lines.length && test(lines[i])) taken.push(lines[i++]);
    return taken;
  };
  while (i < lines.length) {
    const line = lines[i];
    const key = i;
    const heading = line.match(HEADING);
    if (!line.trim()) {
      i++;
    } else if (line.startsWith('```')) {
      i++;
      out.push(<pre key={key} style={{ background: 'var(--surface-alt)', padding: '8px', overflow: 'auto' }}>{take(l => !l.startsWith('```')).join('\n')}</pre>);
      i++;
    } else if (heading) {
      const Tag = `h${Math.min(heading[1].length + 1, 5)}`;
      out.push(<Tag key={key}>{inline(heading[2])}</Tag>);
      i++;
    } else if (LIST_ITEM.test(line)) {
      const List = /^\s*\d/.test(line) ? 'ol' : 'ul';
      out.push(<List key={key}>{take(l => LIST_ITEM.test(l)).map((l, n) => <li key={n}>{inline(l.replace(LIST_ITEM, ''))}</li>)}</List>);
    } else if (line.trim().startsWith('|')) {
      const rows = take(l => l.trim().startsWith('|')).filter(l => !/^[\s|:-]+$/.test(l)).map(cells);
      out.push(
        <table key={key} style={{ borderCollapse: 'collapse', marginBottom: '8px' }}>
          <tbody>{rows.map((row, r) => (
            <tr key={r}>{row.map((c, n) => (r === 0
              ? <th key={n} style={cellStyle}>{inline(c)}</th>
              : <td key={n} style={cellStyle}>{inline(c)}</td>))}</tr>
          ))}</tbody>
        </table>
      );
    } else {
      // The first line is always taken, so the loop moves on.
      const first = lines[i++];
      const rest = take(l => l.trim() && !l.startsWith('```') && !HEADING.test(l) && !LIST_ITEM.test(l) && !l.trim().startsWith('|'));
      out.push(<p key={key}>{inline([first, ...rest].join(' '))}</p>);
    }
  }
  return out;
}

function ArticleText({ text }) {
  return <div style={{ fontSize: '14px', lineHeight: 1.5, maxWidth: '70em', overflowWrap: 'anywhere' }}>{blocks(text || '')}</div>;
}
export default ArticleText;
