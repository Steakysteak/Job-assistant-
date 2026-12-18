"use client";

import { useEffect, useRef } from "react";
import { CheckCircle2, LoaderCircle, Sparkles } from "lucide-react";
import { SurfaceSection } from "@/components/ui/surface-section";
import { useAnalyzePost } from "@/hooks/use-analyze-post";

/**
 * Paste box built for speed: it starts empty and focused, a paste analyzes at
 * once, and Ctrl/Cmd+Enter submits typed text. Nothing is sent from here.
 */
export function AnalyzePostForm() {
  const { rawText, setRawText, isAnalyzing, error, sentTo, canAnalyze, analyze, analyzeOnPaste } = useAnalyzePost();
  const postBox = useRef<HTMLTextAreaElement>(null);
  // Effects re-run each time the hidden dashboard is shown again, so the cursor is always back in the box.
  useEffect(() => { postBox.current?.focus(); }, []);

  return (
    <SurfaceSection
      id="analyze"
      title="Paste a hiring post"
      description="Paste → it opens ready to send → press Enter twice. You come back here for the next one."
      aside={<Sparkles size={18} color="#176f50" />}
    >
      <form className="surface-body" onSubmit={(event) => { event.preventDefault(); if (canAnalyze) void analyze(); }}>
        {sentTo && <div className="notice" role="status"><CheckCircle2 size={14} /> Sent to <strong>{sentTo}</strong>. Paste the next post.</div>}
        <label className="field-label" htmlFor="post-text">Post text</label>
        <textarea
          id="post-text"
          ref={postBox}
          className="textarea"
          value={rawText}
          onChange={(event) => setRawText(event.target.value)}
          onPaste={analyzeOnPaste}
          onKeyDown={(event) => { if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) event.currentTarget.form?.requestSubmit(); }}
          placeholder="Paste the post here (Ctrl+V). It is analyzed instantly."
          maxLength={50000}
          disabled={isAnalyzing}
        />
        <div className="button-row">
          <button className="button button-primary" type="submit" disabled={!canAnalyze}>
            {isAnalyzing ? <LoaderCircle className="spin" /> : <Sparkles />}
            {isAnalyzing ? "Analyzing" : "Analyze post"}
          </button>
          <span className="small-muted">Ctrl+Enter also analyzes. Nothing is sent without your confirmation.</span>
        </div>
        {error && <div className="notice notice-error" role="alert">{error}</div>}
      </form>
    </SurfaceSection>
  );
}
