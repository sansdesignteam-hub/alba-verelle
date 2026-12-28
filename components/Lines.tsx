/** Prints a title with its designed line breaks. See `steps` and `statement` in lib/content.ts. */
export function Lines({ text }: { text: string }) {
  return text.split(/([|^]|\*.)/).map((part, i) =>
    part === "|" ? <br key={i} /> : part === "^" ? <br key={i} className="phone:hidden" /> : part[0] === "*" ? <span key={i} className="flourish flourish-small">{part[1]}</span> : part,
  );
}
