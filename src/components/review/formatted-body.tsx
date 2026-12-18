import { splitBoldSegments } from "@/lib/templates/rich-text";

/** A template body as the recipient sees it: `**bold**` runs in bold, everything else as typed. */
export function FormattedBody({ body }: { body: string }) {
  return (
    <>
      {splitBoldSegments(body).map((segment, index) => (segment.isBold ? <strong key={index}>{segment.text}</strong> : <span key={index}>{segment.text}</span>))}
    </>
  );
}
