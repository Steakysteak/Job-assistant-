import { describe, expect, it } from "vitest";
import { extractEmails } from "../src/lib/parser/extract-emails";
import { extractJobDetails } from "../src/lib/parser/extract-job-details";
import { BACKEND_POST, FRONTEND_POST, MERN_SAMPLE_POST } from "./fixtures/sample-posts";

describe("email extraction", () => {
  it("extracts the recipient from the supplied sample post", () => {
    expect(extractEmails(MERN_SAMPLE_POST)).toEqual(["thamizharasi@taglynk.com"]);
  });

  it("returns every distinct address, lower-cased, in order", () => {
    expect(extractEmails("jobs@example.com or Recruiter@Example.org, JOBS@example.com")).toEqual(["jobs@example.com", "recruiter@example.org"]);
  });

  it("returns an empty list when no address exists", () => {
    expect(extractEmails("No recruiter email included #hiring")).toEqual([]);
  });

  it("rejects malformed addresses, file names and emails hidden in URLs", () => {
    const text = "bad..name@example.com user@localhost logo@2x.png https://t.co/x?ref=hidden@tracker.com .dot@example.com";
    expect(extractEmails(text)).toEqual([]);
  });
});

describe("job detail extraction", () => {
  it("extracts the acceptance fixture fields", () => {
    expect(extractJobDetails(MERN_SAMPLE_POST)).toMatchObject({
      jobTitle: "Senior Developer",
      company: "Taglynk",
      location: "Gurugram",
      experience: "6+ Years",
      technologies: expect.arrayContaining(["MongoDB", "Express.js", "React", "Node.js", "REST APIs", "Docker", "AWS", "Azure", "Nginx"]),
    });
  });

  it("handles emoji labels, hybrid mode and year ranges without misreading 'Roles and…'", () => {
    expect(extractJobDetails(FRONTEND_POST)).toMatchObject({
      jobTitle: "Frontend Engineer",
      location: "Pune",
      workMode: "Hybrid",
      experience: "3-5 yrs",
    });
  });

  it("parses minimum experience, WFO and a company introduced with 'at'", () => {
    expect(extractJobDetails(BACKEND_POST)).toMatchObject({
      company: "Finlytics",
      experience: "Minimum 4 years",
      workMode: "On-site",
      location: "Bengaluru",
    });
  });

  it("trims hiring prefixes and company/location suffixes from titles", () => {
    expect(extractJobDetails("Hiring Backend Developer at Smoke Labs\nJava").jobTitle).toBe("Backend Developer");
    expect(extractJobDetails("We are hiring a React Developer (Remote) in Pune").jobTitle).toBe("React Developer");
  });

  it("stops company names at sentence punctuation", () => {
    expect(extractJobDetails("Join Uiproof Two. Contact x@uiproof.dev").company).toBe("Uiproof Two");
  });

  it("leaves company blank instead of guessing from a technology", () => {
    expect(extractJobDetails("Looking for a developer with React experience. Experience with Node.").company).toBe("");
  });
});
