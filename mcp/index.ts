#!/usr/bin/env node
/**
 * Notice to Done MCP server (stdio transport).
 * Exposes check_eligibility, explain_notice, fill_form.
 * No Cloudflare bindings — the vision provider (when configured) is the
 * host-supplied NTD_AI_HTTP_URL pointing at the deployed app's /api/ai route.
 */

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  ListToolsRequestSchema,
  CallToolRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { pathToFileURL } from "node:url";
import {
  handleCheckEligibility,
  handleExplainNotice,
  handleFillForm,
} from "./tools.js";
import { providerFromEnv } from "./http-provider.js";

const TOOLS = [
  {
    name: "check_eligibility",
    description:
      "Evaluate Medicaid community engagement status from a Facts object. Returns a deterministic Decision (MEETS / EXEMPT / NEEDS_MORE) with cited reasons.",
    inputSchema: {
      type: "object" as const,
      properties: {
        workHoursThisMonth: { type: "number" },
        communityServiceHoursThisMonth: { type: "number" },
        workProgramHoursThisMonth: { type: "number" },
        educationEnrolledHalfTime: { type: "boolean" },
        combinedQualifyingHoursThisMonth: { type: "number" },
        monthlyIncome: { type: "number" },
        isSeasonalWorker: { type: "boolean" },
        sixMonthAverageMonthlyIncome: { type: "number" },
        ageYears: { type: "number" },
        caseId: { type: "string" },
        memberName: { type: "string" },
      },
      additionalProperties: true,
    },
  },
  {
    name: "explain_notice",
    description:
      "Read a Medicaid notice image (base64) and return a plain-language explanation: what is asked, deadline, case ID, state, how to respond.",
    inputSchema: {
      type: "object" as const,
      properties: {
        imageBase64: { type: "string", description: "Base64 JPEG/PNG of the notice" },
        mimeType: { type: "string", description: "image/jpeg or image/png" },
      },
      required: ["imageBase64"],
    },
  },
  {
    name: "fill_form",
    description:
      "Fill the state's official verification form (LA PDF or NE declaration) from Facts. Returns { pdfBase64 }.",
    inputSchema: {
      type: "object" as const,
      properties: {
        facts: { type: "object", additionalProperties: true },
        state: { type: "string", enum: ["LA", "NE"] },
        declarationDate: { type: "string", description: "ISO date for the NE declaration" },
      },
      required: ["state"],
    },
  },
];

const server = new Server(
  { name: "notice-to-done", version: "0.1.0" },
  { capabilities: { tools: {} } }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: TOOLS,
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;
  const provider = providerFromEnv(process.env as Record<string, string | undefined>);

  switch (name) {
    case "check_eligibility":
      return handleCheckEligibility(args);
    case "explain_notice":
      return handleExplainNotice(args, provider);
    case "fill_form":
      return handleFillForm(args);
    default:
      return {
        content: [{ type: "text" as const, text: `Unknown tool: ${name}` }],
        isError: true,
      };
  }
});

async function main(): Promise<void> {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

// Only start the stdio server when executed directly, not when imported by tests.
const invokedDirectly =
  typeof process.argv[1] === "string" &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (invokedDirectly) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
