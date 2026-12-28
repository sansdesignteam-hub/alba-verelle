/** Prints a title with its designed line breaks. See `steps` in lib/content.ts. */
export function Lines({ text }: { text: string }) {
  return text.split(/([|^])/).map((part, i) =>
    part === "|" ? <br key={i} /> : part === "^" ? <br key={i} className="phone:hidden" /> : part,
  );
}
