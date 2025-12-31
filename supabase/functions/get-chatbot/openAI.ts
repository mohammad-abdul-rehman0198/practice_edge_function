import OpenAI from "https://esm.sh/openai";

export const openai = new OpenAI({
  apiKey: Deno.env.get("OPENAI_API_KEY")!,
});
