import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { serve } from "https://deno.land/std@0.177.0/http/server.ts";

import { openai } from "./openAI.ts";
import { supabase } from "./supabaseClient.ts";

serve(async (req) => {
  try {
    const body = await req.json();
    const { userId, message, match_count } = body.record;

    if (!message || !userId || !match_count) {
      return new Response(
        JSON.stringify({
          success: false,
          message: "All fields are required",
        }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    const embeddingResponse = await openai.embeddings.create({
      model: "text-embedding-3-small",
      input: message,
    });
    const embedding = embeddingResponse.data[0].embedding;

    if (!embedding || embedding.length === 0) {
      return new Response(
        JSON.stringify({
          success: false,
          message: "Failed to generate embedding",
        }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }

    const vectorLiteral = `[${embedding.map((v) => v.toFixed(12)).join(",")}]`;
    console.log(vectorLiteral);

    const { data: todos, error } = await supabase.rpc("get_similar_todos", {
      user_id_param: userId,
      query_embedding: vectorLiteral,
      match_count: match_count,
    });


    if (error) {
      return new Response(
        JSON.stringify({ success: false, message: error.message }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }

    const context =
      todos?.length > 0
        ? todos
            .map((todo) => `• ${todo.taskName}: ${todo.description}`)
            .join("\n")
        : "No relevant todos found.";

    const chatResponse = await openai.chat.completions.create({
      model: "gpt-4",
      messages: [
        {
          role: "user",
          content: `
          You are a helpful chatbot assistant.

          User Question: ${message}

          Relevant Context: ${context}
          `,
        },
      ],
    });

    const answer =
      chatResponse.choices?.[0]?.message?.content || "No answer generated.";

    return new Response(JSON.stringify({ success: true, answer }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({
        success: false,
        message: "Server error",
      }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
});
