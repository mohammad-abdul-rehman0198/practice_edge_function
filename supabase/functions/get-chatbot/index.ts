import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { serve } from "https://deno.land/std@0.177.0/http/server.ts";

import { openai } from "./openAI.ts";
import { Todo } from "./interface/todo.ts";
import { supabase } from "./supabaseClient.ts";


serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": Deno.env.get("FRONTEND_URL") || "http://localhost:3000",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Authorization",
        "Access-Control-Allow-Credentials": "true",
      },
    });
  }

  try {
    const body = await req.json();
    const { userId, message, match_count } = body.record;

    if (!message || !userId || !match_count) {
      return new Response(
        JSON.stringify({ success: false, message: "All fields are required" }),
        {
          status: 400,
          headers: {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": Deno.env.get("FRONTEND_URL") || "http://localhost:3000",
            "Access-Control-Allow-Credentials": "true",
          },
        }
      );
    }

    const embeddingResponse = await openai.embeddings.create({
      model: Deno.env.get("OPENAI_EMBEDDING_MODEL") || "text-embedding-3-small",
      input: message,
    });
    const embedding = embeddingResponse.data[0].embedding;

    if (!embedding || embedding.length === 0) {
      return new Response(
        JSON.stringify({
          success: false,
          message: "Failed to generate embedding",
        }),
        {
          status: 500,
          headers: {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": Deno.env.get("FRONTEND_URL") || "http://localhost:3000",
            "Access-Control-Allow-Credentials": "true",
          },
        }
      );
    }

    const { data: todos, error } = await supabase.rpc("get_similar_todos", {
      user_id_param: userId,
      query_embedding: embedding,
      match_count: match_count,
    });

    if (error) {
      return new Response(
        JSON.stringify({ success: false, message: error.message }),
        {
          status: 500,
          headers: {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": Deno.env.get("FRONTEND_URL") || "http://localhost:3000",
            "Access-Control-Allow-Credentials": "true",
          },
        }
      );
    }

    const context =
      todos?.length > 0
        ? todos
            .map((t: Todo) => {
              return `
                Todo Information:
                - ID: ${t.id}
                - Title: ${t.task_name}
                - Description: ${t.description || "N/A"}
                - Status: ${t.status ? "Completed" : "Pending"}
                - Created By: ${t.created_by}
                - Created At: ${t.created_at}
                - Updated By: ${t.updated_by}
                - Updated At: ${t.updated_at}
                - Deleted At: ${t.deleted_at}
                - Deleted By: ${t.deleted_by}
                - Similarity Score: ${t.similarity}

            `.trim();
            })
            .join("\n\n")
        : "No relevant todos found.";

    const chatResponse = await openai.chat.completions.create({
      model: Deno.env.get("OPENAI_CHAT_MODEL") || "gpt-4",
      messages: [
        {
          role: "user",
          content: `
              You are a helpful todo assistant.
              User Question: ${message}
              Relevant Todos: ${context}
                Instructions:
                  - Make sure to respond in the same language as the user's question.
                  - If in relevant todos apear irrelevant todos according to user's question appear than ignore them.
                  - If the user's question is not related to todos, respond with "I'm sorry, I can only help with Todo Application."
                  - If the user's question is not clear, respond with "I'm sorry, I didn't understand your question. Please try again."
                  - In response, provide the title, description, status, created at.
                  - If user ask question about related delete todo than add in response delete at.
          `,
        },
      ],
    });

    const answer =
      chatResponse.choices?.[0]?.message?.content || "No answer generated.";

    return new Response(JSON.stringify({ success: true, answer }), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": Deno.env.get("FRONTEND_URL") || "http://localhost:3000",
        "Access-Control-Allow-Credentials": "true",
      },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ success: false, message: "Server error" }),
      {
        status: 500,
        headers: {
          "Content-Type": "application/json",
          "Access-Control-Allow-Origin": Deno.env.get("FRONTEND_URL") || "http://localhost:3000",
          "Access-Control-Allow-Credentials": "true",
        },
      }
    );
  }
});
