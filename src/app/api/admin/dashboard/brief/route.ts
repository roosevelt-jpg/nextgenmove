import { NextResponse } from "next/server";
import { getAdminSession, unauthorizedResponse } from "@/lib/admin/session";
import { buildAdminMorningBrief } from "@/lib/admin/morning-brief";

export async function GET() {
  const session = await getAdminSession();
  if (!session) return unauthorizedResponse();

  try {
    const brief = await buildAdminMorningBrief();
    return NextResponse.json({ brief });
  } catch (error) {
    console.error("admin_morning_brief_failed", error);
    return NextResponse.json({ error: "brief_failed" }, { status: 500 });
  }
}
