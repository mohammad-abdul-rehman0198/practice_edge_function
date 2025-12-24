import "jsr:@supabase/functions-js/edge-runtime.d.ts"

import todos from "../../utils/todos.ts";


Deno.serve(async (req) => {
  const data = todos;

  return new Response(
    JSON.stringify(data),
    { headers: { "Content-Type": "application/json" } },
  )
})

