import { NextResponse } from "next/server";
import { getOptionalAuthContext } from "@/lib/supabase/auth";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({
      configured: false,
      authenticated: false,
      profile: null,
      sites: [],
    });
  }

  const ctx = await getOptionalAuthContext();
  if (!ctx) {
    return NextResponse.json({
      configured: true,
      authenticated: false,
      profile: null,
      sites: [],
    });
  }

  const { data: sites } = await ctx.supabase
    .from("sites")
    .select("*")
    .order("created_at", { ascending: true });

  return NextResponse.json({
    configured: true,
    authenticated: true,
    profile: ctx.profile,
    sites: sites || [],
  });
}
