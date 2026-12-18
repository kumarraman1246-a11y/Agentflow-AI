import { describe, expect, it } from "vitest";
import {
  importApiSnippet,
  parseCurlCommand,
  parseFetchSnippet,
  parseOpenApiSpec,
} from "./api-importer";

describe("api-importer", () => {
  it("parses Chrome DevTools cURL with Cookie and JSON body", () => {
    const curl = `curl 'https://workspace-inky-six.vercel.app/api/proposals' \\
      -X POST \\
      -H 'Content-Type: application/json' \\
      -b 'sb-auth-token=abc123' \\
      --data-raw '{"jobId":"job-1","coverLetter":"Hello","rate":75}'`;

    const res = parseCurlCommand(curl);
    expect(res.baseUrl).toBe("https://workspace-inky-six.vercel.app");
    expect(res.authType).toBe("api_key");
    expect(res.apiKeyHeader).toBe("Cookie");
    expect(res.secretValue).toBe("sb-auth-token=abc123");
    expect(res.endpoints[0]).toMatchObject({
      method: "POST",
      path: "/api/proposals",
      requiredFields: ["jobId", "coverLetter", "rate"],
      sampleBody: { jobId: "job-1", coverLetter: "Hello", rate: 75 },
    });
  });

  it("parses Chrome DevTools fetch() snippet with Bearer token", () => {
    const snippet = `fetch("https://api.example.com/v1/orders?limit=10", {
      "headers": {
        "Authorization": "Bearer secret-jwt"
      },
      "method": "GET"
    })`;

    const res = parseFetchSnippet(snippet);
    expect(res.baseUrl).toBe("https://api.example.com");
    expect(res.authType).toBe("bearer");
    expect(res.secretValue).toBe("secret-jwt");
    expect(res.endpoints[0]?.path).toBe("/v1/orders?limit=10");
  });

  it("parses OpenAPI 3.x specification and extracts required fields", () => {
    const spec = {
      openapi: "3.0.0",
      info: { title: "Jobs API" },
      servers: [{ url: "https://jobs.example.com" }],
      paths: {
        "/api/proposals": {
          post: {
            summary: "Submit a job proposal",
            requestBody: {
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    required: ["jobId", "coverLetter"],
                    properties: {
                      jobId: { type: "string" },
                      coverLetter: { type: "string" },
                      hourlyRate: { type: "number", example: 65 },
                    },
                  },
                },
              },
            },
          },
        },
      },
    };

    const res = parseOpenApiSpec(spec);
    expect(res.name).toBe("Jobs API");
    expect(res.baseUrl).toBe("https://jobs.example.com");
    expect(res.endpoints[0]).toMatchObject({
      method: "POST",
      path: "/api/proposals",
      name: "Submit a job proposal",
      requiredFields: ["jobId", "coverLetter"],
      sampleBody: {
        jobId: "<jobId>",
        coverLetter: "<coverLetter>",
        hourlyRate: 65,
      },
    });
  });

  it("auto-detects snippet type via importApiSnippet", () => {
    const res = importApiSnippet(
      `curl https://jsonplaceholder.typicode.com/users/1`,
    );
    expect(res.baseUrl).toBe("https://jsonplaceholder.typicode.com");
    expect(res.endpoints[0]?.method).toBe("GET");
    expect(res.endpoints[0]?.path).toBe("/users/1");
  });

  it("parses Windows Chrome DevTools 'Copy as cURL (cmd)' with ^\" escaping", () => {
    const cmdCurl = `curl --url ^"https://workspace-inky-six.vercel.app/api/jobs?limit=50^" ^\r\n  -H ^"accept: */*^" ^\r\n  -b ^"sb-auth-token=xyz^" ^\r\n  -H ^"user-agent: Mozilla/5.0 ^(Windows NT 10.0^)^"`;

    const res = parseCurlCommand(cmdCurl);
    expect(res.baseUrl).toBe("https://workspace-inky-six.vercel.app");
    expect(res.authType).toBe("api_key");
    expect(res.apiKeyHeader).toBe("Cookie");
    expect(res.secretValue).toBe("sb-auth-token=xyz");
    expect(res.endpoints[0]?.method).toBe("GET");
    expect(res.endpoints[0]?.path).toBe("/api/jobs?limit=50");
  });
});
