import type {
  ChatInput,
  Events,
  Failure,
  Review,
} from "../../shared/contracts/index.js";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export function validReview(r: Review, revision: number, now = Date.now()) {
  return (
    r.revision === revision &&
    r.eligible &&
    Date.parse(r.expires_at) > now &&
    r.steps === (r.total > 2000 ? 2 : 1) &&
    (r.step === 1 || (r.step === 2 && r.steps === 2))
  );
}
export async function stream(
  body: ReadableStream<Uint8Array>,
  emit: (event: keyof Events, data: Events[keyof Events]) => void,
) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done)
        throw Error(
          "Chat interrupted. Check your cart and orders before trying again.",
        );
      buffer += decoder.decode(chunk.value, { stream: true });
      const frames = buffer.split(/\r?\n\r?\n/);
      buffer = frames.pop()!;
      for (const frame of frames) {
        const event = frame.match(/^event:\s*(\w+)/m)?.[1] as keyof Events;
        const raw = frame.match(/^data: *(.*)/m)?.[1];
        if (!event || !raw) continue;
        let data;
        try {
          data = JSON.parse(raw);
        } catch {
          throw Error("Unreadable chat update. Check your orders.");
        }
        emit(event, data);
        if (event === "done") return;
      }
    }
  } finally {
    await reader.cancel();
  }
}
export function client(token = "") {
  async function request(
    path: string,
    body?: unknown,
    method = body ? "POST" : "GET",
  ) {
    const response = await fetch("/api/" + path, {
      method,
      headers: {
        ...(token ? { Authorization: "Bearer " + token } : {}),
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(60000),
    });
    if (!response.ok) {
      const failure: Failure | undefined = await response
        .json()
        .catch(() => undefined);
      throw new ApiError(
        response.status,
        failure?.error?.message
          ? [failure.error.message, failure.error.recovery]
              .filter(Boolean)
              .join(" ")
          : "Service unavailable. Please refresh.",
      );
    }
    return response;
  }
  return {
    async json<T>(path: string, body?: unknown, method?: string): Promise<T> {
      return (await request(path, body, method)).json();
    },
    async chat(input: ChatInput, emit: Parameters<typeof stream>[1]) {
      await stream((await request("chat", input)).body!, emit);
    },
  };
}
