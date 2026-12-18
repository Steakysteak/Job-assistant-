import { describe, expect, it } from "vitest";
import { classifyRole } from "../src/lib/classifier/classify-role";
import { BACKEND_POST, FRONTEND_POST, MERN_SAMPLE_POST } from "./fixtures/sample-posts";

describe("role classification", () => {
  it("classifies the MERN acceptance sample as full stack, never frontend or backend", () => {
    const result = classifyRole(MERN_SAMPLE_POST, "Senior Developer");
    expect(result.category).toBe("FULL_STACK");
    expect(result.confidence).toBeGreaterThan(0.5);
    expect(result.matchedSignals).toContain("MERN stack");
  });

  it("classifies explicit frontend and backend posts", () => {
    expect(classifyRole(FRONTEND_POST).category).toBe("FRONTEND");
    expect(classifyRole(BACKEND_POST).category).toBe("BACKEND");
    expect(classifyRole("React, CSS and TypeScript", "Frontend Engineer").category).toBe("FRONTEND");
  });

  it("classifies GenAI roles from titles and AI skills", () => {
    expect(classifyRole("Hiring a GenAI Engineer: LLMs, LangChain, RAG and Python").category).toBe("GENAI");
    expect(classifyRole("AI Engineer needed to build agentic workflows with OpenAI and vector databases").category).toBe("GENAI");
    expect(classifyRole("Experience with LLMs, RAG, LangChain and prompt engineering").category).toBe("GENAI");
  });

  it("does not treat the English word 'rag' as RAG", () => {
    expect(classifyRole("Wipe the desk with a rag").matchedSignals).toEqual([]);
  });

  it("classifies an explicit full stack title", () => {
    expect(classifyRole("Full Stack Developer needed. Angular + Java.").category).toBe("FULL_STACK");
  });

  it("sends generic or conflicting evidence to manual review", () => {
    expect(classifyRole("Looking for a talented engineer").category).toBe("NEEDS_REVIEW");
    expect(classifyRole("React, CSS, Node.js, Django").category).toBe("NEEDS_REVIEW");
    expect(classifyRole("Frontend Engineer and Backend Engineer openings").category).toBe("NEEDS_REVIEW");
  });

  it("ignores English words that look like technologies", () => {
    const prose = "Go ahead and apply. I mean it: express your interest and we will rest a bit.";
    const result = classifyRole(prose);
    expect(result.category).toBe("NEEDS_REVIEW");
    expect(result.matchedSignals).toEqual([]);
  });

  it("returns zero confidence and an explanation whenever review is needed", () => {
    const result = classifyRole("We are a growing company");
    expect(result).toMatchObject({ category: "NEEDS_REVIEW", confidence: 0 });
    expect(result.explanation).toMatch(/Choose a category manually/);
  });
});
