import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import { NodeModel } from "@/models/Node";

export async function DELETE(
  _request: NextRequest,
  ctx: RouteContext<"/api/nodes/[id]">
) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }

  const { id } = await ctx.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return NextResponse.json({ error: "Invalid node ID." }, { status: 400 });
  }

  try {
    await connectToDatabase();

    const deleted = await NodeModel.findOneAndDelete({
      _id: id,
      ownerId: user.id,
    }).lean();

    if (!deleted) {
      return NextResponse.json(
        { error: "Kitchen node not found." },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { message: "Node deleted.", deletedId: id },
      { status: 200 }
    );
  } catch (error) {
    console.error("DELETE /api/nodes/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to delete kitchen node." },
      { status: 500 }
    );
  }
}
