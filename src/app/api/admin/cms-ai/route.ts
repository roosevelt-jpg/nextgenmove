import { NextResponse } from "next/server";
import { z } from "zod";
import {
  generateGeminiReplyWithTools,
} from "@/lib/ai/gemini";
import {
  CMS_EDITOR_SYSTEM,
  CMS_EDITOR_TOOL_DECLARATIONS,
  executeCmsEditorTool,
  type CmsAiChange,
} from "@/lib/ai/cms-editor-tools";
import {
  getAdminSession,
  logActivity,
  unauthorizedResponse,
} from "@/lib/admin/session";
import {
  clientIpFromRequest,
  enforceRateLimit,
  rateLimitResponse,
} from "@/lib/security/rate-limit";

const schema = z.object({
  message: z.string().trim().min(1).max(4000),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "model"]),
        text: z.string().max(4000),
      }),
    )
    .max(20)
    .optional(),
});

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return unauthorizedResponse();
  }

  const ip = clientIpFromRequest(request);
  const limited = await enforceRateLimit({
    key: `admin:cms-ai:${session.uid}:${ip}`,
    limit: 20,
    windowSec: 60,
  });
  if (!limited.allowed) {
    return rateLimitResponse(limited.retryAfterSec);
  }

  try {
    const body = schema.parse(await request.json());
    const changes: CmsAiChange[] = [];

    const reply = await generateGeminiReplyWithTools({
      system: [
        CMS_EDITOR_SYSTEM,
        `Admin uid: ${session.uid}.`,
        "After writing, summarize changes for a non-technical editor.",
      ].join("\n\n"),
      userMessage: body.message,
      history: body.history,
      tools: CMS_EDITOR_TOOL_DECLARATIONS,
      maxRounds: 5,
      executeTool: async (name, args) => {
        const { result, change } = await executeCmsEditorTool(
          name,
          args,
          session.uid,
        );
        if (change) {
          changes.push(change);
        }
        return result;
      },
    });

    if (changes.length) {
      await logActivity({
        actorId: session.uid,
        actorRole: session.role,
        action: "cms_ai_write",
        targetType: "cms",
        targetId: changes.map((c) => `${c.collection}/${c.id}`).join(","),
        metadata: {
          changes,
          messagePreview: body.message.slice(0, 200),
        },
      });
    }

    return NextResponse.json({ reply, changes });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "invalid_request" }, { status: 400 });
    }
    if (error instanceof Error && error.message === "gemini_not_configured") {
      return NextResponse.json({ error: "gemini_not_configured" }, { status: 503 });
    }
    if (error instanceof Error && error.message === "gemini_invalid_key") {
      return NextResponse.json({ error: "gemini_invalid_key" }, { status: 503 });
    }
    if (error instanceof Error && error.message === "gemini_model_unavailable") {
      return NextResponse.json(
        { error: "gemini_model_unavailable" },
        { status: 503 },
      );
    }
    if (error instanceof Error && error.message === "gemini_quota_exhausted") {
      return NextResponse.json({ error: "gemini_quota_exhausted" }, { status: 503 });
    }
    if (error instanceof Error && error.message === "gemini_empty_response") {
      return NextResponse.json({ error: "gemini_empty_response" }, { status: 503 });
    }
    console.error("cms_ai_failed", error);
    return NextResponse.json({ error: "cms_ai_failed" }, { status: 500 });
  }
}
