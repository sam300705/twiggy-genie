import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { Tools, Events } from "../../shared/contracts/index.js";
export type Emit = <K extends keyof Events>(key: K, data: Events[K]) => void;
export async function connect(auth: string, emit: Emit) {
  const url = new URL(process.env.MCP_URL!);
  if (
    url.origin !== new URL(process.env.APP_ORIGIN!).origin ||
    url.pathname != "/mcp"
  )
    throw Error("Invalid MCP endpoint");
  const client = new Client({ name: "twiggy", version: "1" });
  const transport = new StreamableHTTPClientTransport(url, {
    requestInit: { headers: { Authorization: auth }, redirect: "error" },
  });
  try {
    await client.connect(transport, { timeout: 6000 });
  } catch (e) {
    await client.close();
    throw e;
  }
  let calls = 0;
  async function call<K extends keyof Tools>(
    name: K,
    args: Tools[K][0],
  ): Promise<Tools[K][1]> {
    if (++calls > 10) throw Error("Tool limit");
    emit("tool_started", { name });
    let ok = false;
    try {
      const r = await client.callTool(
        { name, arguments: { ...args } },
        undefined,
        { timeout: 7000 },
      );
      if (r.isError || !r.structuredContent) {
        const code = (
          (r.structuredContent as Record<string, unknown> | undefined)
            ?.error as { code?: string }
        )?.code;
        throw Error(code && /^[A-Z_]{2,45}$/.test(code) ? code : "TOOL_FAILED");
      }
      ok = true;
      return r.structuredContent as unknown as Tools[K][1];
    } finally {
      emit("tool_finished", { name, ok });
    }
  }
  return { call, client };
}
