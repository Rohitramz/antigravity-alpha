import { NextResponse } from "next/server"
import prisma from "@/lib/prisma"

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const userId = searchParams.get("userId")
  const restaurantId = searchParams.get("restaurantId")

  if (!userId || !restaurantId) {
    return NextResponse.json({ success: false, error: "Missing parameters" }, { status: 400 })
  }

  try {
    const membership = await prisma.membership.findUnique({
      where: {
        userId_restaurantId: { userId, restaurantId }
      },
      include: {
        transactions: {
          where: { type: "EARN" }, // Only fetching bills paid, not bonus or expiry
          orderBy: { createdAt: "desc" },
          include: {
            favoriteDish: true
          }
        }
      }
    })

    if (!membership) {
        return NextResponse.json({ success: false, error: "Membership not found" }, { status: 404 })
    }

    return NextResponse.json({ 
        success: true, 
        history: membership.transactions
    })
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}
