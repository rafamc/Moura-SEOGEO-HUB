import { NextRequest, NextResponse } from "next/server";
import { receiveReading } from "@/lib/connector";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Chamado pelo plugin Moura Conector (1.3 em diante), sem login. A chave do site vai no Authorization. */
export async function POST(request: NextRequest) {
  try {
    const { status, body } = await receiveReading(request, createSupabaseAdminClient);
    return NextResponse.json(body, { status });
  } catch (err) {
    console.error("[conector/leitura]", err);
    return NextResponse.json({ error: "O Hub não conseguiu guardar a rolagem e os cliques. Tente mais tarde." }, { status: 500 });
  }
}
