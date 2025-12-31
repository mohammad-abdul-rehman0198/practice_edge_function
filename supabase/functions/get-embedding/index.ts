import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { serve } from "https://deno.land/std@0.177.0/http/server.ts";

import { openai } from "./openAI.ts";
import { supabase } from "./supabaseClient.ts";

serve(async (req) => {
  try {
    const body = await req.json();
    const { id, task_name, description, created_at, created_by, status } =
      body.record;

    if (!task_name) {
      return new Response(
        JSON.stringify({ success: false, message: "Task name required" }),
        { status: 400 }
      );
    }

    const embeddingText = `
    Todo Information:
    - Title: ${task_name}
    - Description: ${description}
    - Status: ${status ? "Completed" : "Pending"}
    - Created By: ${created_by}
    - Created At: ${created_at}
    `;

    const embeddingResponse = await openai.embeddings.create({
      model: "text-embedding-3-small",
      input: embeddingText,
    });

    const vector = embeddingResponse.data[0].embedding;

    const {data, error } = await supabase.from("embeddings").insert({
      todo_id: id,
      embedding: vector,
    });

    if (error) {
      return new Response(JSON.stringify({ error: error.message }), {
        status: 500,
      });
    }

    return new Response(
      JSON.stringify({ success: true, embedding_length: vector.length }),
      { status: 200 }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ success: false, error: "Server error" }),
      { status: 500 }
    );
  }
});
