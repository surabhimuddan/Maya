/** Read-only code display. Content is rendered as text only — never executed. */
export function CodeBlock({ code, language }: { code: string; language?: string }) {
  return (
    <figure className="overflow-hidden rounded-xl border border-line bg-[#1e1c2e]">
      {language && (
        <figcaption className="border-b border-white/10 px-4 py-1.5 font-mono text-xs text-[#b9b6d3]">{language}</figcaption>
      )}
      <pre className="overflow-x-auto p-4 text-sm leading-relaxed text-[#ecebf7]" tabIndex={0} aria-label={language ? `${language} code` : "Code"}>
        <code>{code}</code>
      </pre>
    </figure>
  );
}
