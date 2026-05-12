import { getModelName, getModelPricing, getOpenAIClient } from "@/lib/openai";

type StreamRequest = {
  prompt?: string;
  model?: string;
  temperature?: number;
};

function writeLine(
  controller: ReadableStreamDefaultController<Uint8Array>,
  encoder: TextEncoder,
  payload: unknown,
) {
  controller.enqueue(encoder.encode(`${JSON.stringify(payload)}\n`));
}

export async function POST(request: Request) {
  const encoder = new TextEncoder();

  try {
    const body = (await request.json()) as StreamRequest;
    const prompt = body.prompt?.trim();

    if (!prompt) {
      return Response.json({ error: "Prompt is required." }, { status: 400 });
    }

    const model = getModelName(body.model);
    const pricing = getModelPricing(model);
    const temperature =
      typeof body.temperature === "number" && Number.isFinite(body.temperature)
        ? Math.min(2, Math.max(0, body.temperature))
        : 0.7;

    const openai = getOpenAIClient();
    const startedAt = performance.now();

    const upstream = await openai.responses.create({
      model,
      temperature,
      input: prompt,
      stream: true,
    });

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          for await (const event of upstream) {
            if (event.type === "response.output_text.delta") {
              if (event.delta) {
                writeLine(controller, encoder, { type: "delta", text: event.delta });
              }
            } else if (event.type === "response.completed") {
              const usage = event.response.usage;
              writeLine(controller, encoder, {
                type: "done",
                model,
                pricing,
                latencyMs: performance.now() - startedAt,
                usage: {
                  inputTokens: usage?.input_tokens ?? 0,
                  outputTokens: usage?.output_tokens ?? 0,
                  totalTokens: usage?.total_tokens ?? 0,
                },
              });
            } else if (event.type === "error") {
              writeLine(controller, encoder, {
                type: "error",
                message: event.message || "Model stream error.",
              });
            } else if (event.type === "response.failed") {
              const err = event.response.error;
              writeLine(controller, encoder, {
                type: "error",
                message: err?.message ?? "Response failed.",
              });
            }
          }
        } catch (error) {
          const message =
            error instanceof Error ? error.message : "Unexpected stream error.";
          writeLine(controller, encoder, { type: "error", message });
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unexpected error occurred.";
    return Response.json({ error: message }, { status: 500 });
  }
}
