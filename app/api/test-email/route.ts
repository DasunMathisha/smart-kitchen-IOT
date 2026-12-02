import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { sendDangerAlertEmail } from "@/lib/email";
import { connectToDatabase } from "@/lib/mongodb";
import { NodeModel } from "@/models/Node";

export async function POST(request: NextRequest) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }

  let requestedNodeId = "KITCHEN-01";
  try {
    const body = (await request.json()) as { nodeId?: unknown };
    if (typeof body?.nodeId === "string" && body.nodeId.trim()) {
      requestedNodeId = body.nodeId.trim().toUpperCase();
    }
  } catch {
    // Optional JSON body
  }

  const recipient = process.env.ALERT_TO_EMAIL?.trim() || user.email;
  if (!recipient) {
    return NextResponse.json(
      {
        error:
          "No recipient email configured. Set ALERT_TO_EMAIL in .env.local.",
      },
      { status: 400 }
    );
  }

  try {
    await connectToDatabase();
    const node = await NodeModel.findOne({
      nodeId: requestedNodeId,
      ownerId: user.id,
    })
      .select("name nodeId")
      .lean();

    const nodeName = node?.name ?? "Main Kitchen";
    const nodeId = node?.nodeId ?? requestedNodeId;

    await sendDangerAlertEmail({
      to: recipient,
      nodeName,
      nodeId,
      sensorType: "Gas & Smoke (Test Alert)",
      currentReading: "2450 ADC (Test)",
      recommendedAction:
        "This is a test verification email. When a real hazard occurs, you will receive instructions like: Turn off gas valve & ventilate immediately.",
      timestamp: new Date(),
      isTest: true,
    });

    return NextResponse.json(
      {
        message: `Test alert email sent to ${recipient}.`,
        recipient,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("POST /api/test-email error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to send test alert email.",
      },
      { status: 500 }
    );
  }
}
