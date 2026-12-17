"use client";

import { LoaderCircle, Sparkles } from "lucide-react";
import { SurfaceSection } from "@/components/ui/surface-section";
import { useAnalyzePost } from "@/hooks/use-analyze-post";

/** Paste box that analyzes a post locally and opens its review page. Nothing is sent here. */
export function AnalyzePostForm() {
  const { rawText, setRawText, isAnalyzing, error, canAnalyze, analyze } = useAnalyzePost();

  return (
    <SurfaceSection
      id="analyze"
      title="Analyze a hiring post"
      description="Paste the full post text. Extraction and classification run locally; nothing is sent."
      aside={<Sparkles size={18} color="#176f50" />}
    >
      <form className="surface-body" onSubmit={(event) => { event.preventDefault(); void analyze(); }}>
        <label className="field-label" htmlFor="post-text">Post text</label>
        <textarea
          id="post-text"
          className="textarea"
          value={rawText}
          onChange={(event) => setRawText(event.target.value)}
          placeholder="Paste the role description, including any contact email…"
          maxLength={50000}
        />
        <div className="button-row">
          <button className="button button-primary" type="submit" disabled={!canAnalyze}>
            {isAnalyzing ? <LoaderCircle className="spin" /> : <Sparkles />}
            {isAnalyzing ? "Analyzing" : "Analyze post"}
          </button>
          <span className="small-muted">You will review every field before anything can be sent.</span>
        </div>
        {error && <div className="notice notice-error" role="alert">{error}</div>}
      </form>
    </SurfaceSection>
  );
}
