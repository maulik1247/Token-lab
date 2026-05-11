import { getModelName, getModelPricing, getOpenAIClient } from "@/lib/openai";

type ChatRequest = {
  prompt: string;
  model?: string;
};

type ComparisonResult = {
  temperature: number;
  output: string;
  latencyMs: number;
  usage: {
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
  };
};

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Partial<ChatRequest>;
    const prompt = body.prompt?.trim();

    if (!prompt) {
      return Response.json(
        { error: "Prompt is required." },
        { status: 400 },
      );
    }

    const openai = getOpenAIClient();
    const model = getModelName(body.model);
    const pricing = getModelPricing(model);
    const temperatures = [0, 0.7, 1.0] as const;

    const results = await Promise.all(
      temperatures.map(async (temperature) => {
        const startedAt = performance.now();
        const completion = await openai.responses.create({
          model,
          temperature,
          input: prompt,
        });
        const latencyMs = performance.now() - startedAt;

        return {
          temperature,
          output: completion.output_text ?? "",
          latencyMs,
          usage: {
            inputTokens: completion.usage?.input_tokens ?? 0,
            outputTokens: completion.usage?.output_tokens ?? 0,
            totalTokens: completion.usage?.total_tokens ?? 0,
          },
        } satisfies ComparisonResult;
      }),
    );

    const usage = results.reduce(
      (acc, result) => ({
        inputTokens: acc.inputTokens + result.usage.inputTokens,
        outputTokens: acc.outputTokens + result.usage.outputTokens,
        totalTokens: acc.totalTokens + result.usage.totalTokens,
      }),
      { inputTokens: 0, outputTokens: 0, totalTokens: 0 },
    );

    return Response.json({ model, results, usage, pricing });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Unexpected error occurred while generating response.";

    return Response.json({ error: message }, { status: 500 });
  }
}
