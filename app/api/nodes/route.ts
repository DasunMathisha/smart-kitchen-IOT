import { NextRequest, NextResponse, connection } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import { NodeModel } from "@/models/Node";

const NODE_ID_REGEX = /^[A-Z0-9][A-Z0-9_-]{1,31}$/;

export async function GET() {
  await connection();

  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }

  try {
    await connectToDatabase();
    const nodes = await NodeModel.find({ ownerId: user.id })
      .sort({ createdAt: 1 })
      .lean();

    return NextResponse.json(
      { nodes },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      }
    );
  } catch (error) {
    console.error("GET /api/nodes error:", error);
    return NextResponse.json(
      { error: "Failed to fetch kitchen nodes." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json(
      { error: "Request body must be a JSON object." },
      { status: 400 }
    );
  }

  const raw = body as Record<string, unknown>;
  const nodeId =
    typeof raw.nodeId === "string" ? raw.nodeId.trim().toUpperCase() : "";
  const name = typeof raw.name === "string" ? raw.name.trim() : "";
  const location = typeof raw.location === "string" ? raw.location.trim() : "";

  if (!NODE_ID_REGEX.test(nodeId)) {
    return NextResponse.json(
      {
        error:
          "nodeId must be 2–32 characters using letters, numbers, hyphens, or underscores (e.g., KITCHEN-01).",
      },
      { status: 400 }
    );
  }

  if (name.length < 2 || name.length > 80) {
    return NextResponse.json(
      { error: "Node name must be between 2 and 80 characters." },
      { status: 400 }
    );
  }

  if (location.length < 2 || location.length > 120) {
    return NextResponse.json(
      { error: "Location must be between 2 and 120 characters." },
      { status: 400 }
    );
  }

  try {
    await connectToDatabase();

    const existing = await NodeModel.findOne({ nodeId }).lean();
    if (existing) {
      return NextResponse.json(
        { error: `Node ID "${nodeId}" is already registered.` },
        { status: 409 }
      );
    }

    const node = await NodeModel.create({
      nodeId,
      name,
      location,
      ownerId: user.id,
    });

    return NextResponse.json({ node }, { status: 201 });
  } catch (error) {
    console.error("POST /api/nodes error:", error);
    return NextResponse.json(
      { error: "Failed to create kitchen node." },
      { status: 500 }
    );
  }
}
