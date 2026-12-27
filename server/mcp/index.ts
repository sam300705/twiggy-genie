import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import {
  ListToolsRequestSchema,
  CallToolRequestSchema,
  ToolSchema,
  type Tool,
} from "@modelcontextprotocol/sdk/types.js";
import type { Request, Response } from "express";
import { z } from "zod";
import { authenticate, fail, failure } from "../auth/index.js";
import { inputs, outputs } from "../commerce/schema.js";
import { call } from "../commerce/index.js";
type Name = keyof typeof inputs;
const descriptions: Record<Name, string> = {
  search_restaurants:
    "Find eligible dishes and open restaurants in your profile city. Prices in INR. ETA uses a simulated city centre without a saved address.",
  get_menu:
    "Inspect exact dish IDs and eligibility. Check listed allergens and reasons. Missing labels do not guarantee safety.",
  add_to_cart:
    "Edit one restaurant cart by exact ID. Add increments, set zero removes, replace swaps one line. Clear explicitly before switching. Send expected_revision.",
  view_cart:
    "Read the committed cart, revision, total in INR and estimated minutes.",
  preview_order:
    "Request an expiring itemized review. Show the full bill and destination and wait for explicit human approval.",
  place_order:
    "Only after explicit human approval of this exact review. SECOND_CONFIRMATION_REQUIRED means show the new review and await another independent approval.",
  track_order: "Check your order status and cancellation window.",
  cancel_order:
    "Cancel a specific owned order only on explicit request while PLACED or ACCEPTED.",
};
function schema(s: z.ZodType) {
  const { $schema, ...json } = z.toJSONSchema(s, { target: "draft-7" });
  return { ...json, type: "object" as const };
}
const tools: Tool[] = (Object.keys(inputs) as Name[]).map((name) =>
  ToolSchema.parse({
    name,
    description: descriptions[name],
    inputSchema: schema(inputs[name]),
    outputSchema: schema(
      z.union([
        outputs[name],
        z.object({
          error: z.object({
            code: z.string(),
            message: z.string(),
            recovery: z.string().optional(),
          }),
        }),
      ]),
    ),
  }),
);
export async function mcp(req: Request, res: Response) {
  const user = await authenticate(req.get("authorization"));
  const server = new Server(
    { name: "twiggy-genie", version: "1.0.0" },
    { capabilities: { tools: {} } },
  );
  server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools }));
  server.setRequestHandler(CallToolRequestSchema, async ({ params }) => {
    try {
      if (!Object.hasOwn(inputs, params.name)) fail("UNKNOWN_TOOL");
      const result = await call(
        user,
        params.name as Name,
        params.arguments ?? {},
      );
      return {
        content: [{ type: "text", text: JSON.stringify(result) }],
        structuredContent: result,
      };
    } catch (e) {
      const { body } = failure(e);
      return {
        isError: true,
        content: [{ type: "text", text: JSON.stringify(body) }],
        structuredContent: body,
      };
    }
  });
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  res.once("close", () => {
    void server.close().catch(() => {});
  });
  await server.connect(transport);
  await transport.handleRequest(req, res, req.body);
}
