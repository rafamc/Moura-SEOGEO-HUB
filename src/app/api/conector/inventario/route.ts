import { NextRequest, NextResponse } from "next/server";
import { receiveInventory } from "@/lib/connector";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Chamado pelo plugin Moura Conector, sem login. A chave do site vai no cabeçalho Authorization. */
export async function POST(request: NextRequest) {
  try {
    const { status, body } = await receiveInventory(request, createSupabaseAdminClient);
    return NextResponse.json(body, { status });
  } catch (err) {
    // O detalhe fica no log: quem chama de fora não precisa saber como o banco está.
    console.error("[conector]", err);
    return NextResponse.json({ error: "O Hub não conseguiu guardar a lista. Tente mais tarde." }, { status: 500 });
  }
}
