import { NextRequest, NextResponse } from "next/server";
import { receiveLeads } from "@/lib/connector";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Chamado pelo plugin Moura Conector (1.4 em diante), sem login. A chave do site vai no Authorization. */
export async function POST(request: NextRequest) {
  try {
    const { status, body } = await receiveLeads(request, createSupabaseAdminClient);
    return NextResponse.json(body, { status });
  } catch (err) {
    // Só a frase do nosso erro: o objeto inteiro poderia levar dado pessoal para o log.
    console.error("[conector/leads]", err instanceof Error ? err.message : "erro desconhecido");
    return NextResponse.json({ error: "O Hub não conseguiu guardar os leads. Tente mais tarde." }, { status: 500 });
  }
}
