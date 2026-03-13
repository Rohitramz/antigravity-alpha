import { NextResponse } from "next/server"
import prisma from "@/lib/prisma"

export async function POST(request: Request) {
  try {
    const { userId, restaurantId, rating, transactionId, favoriteDishId } = await request.json()

    if (!userId || !restaurantId || !rating) {
      return NextResponse.json({ success: false, error: "Missing parameters" }, { status: 400 })
    }

    const membership = await prisma.membership.findUnique({
      where: { userId_restaurantId: { userId, restaurantId } }
    })

    if (!membership) {
      return NextResponse.json({ success: false, error: "Membership not found" }, { status: 404 })
    }

    // Check if feedback is tied specifically to a bill (Phase 2.6)
    if (transactionId) {
        const tx = await prisma.transaction.findUnique({ where: { id: transactionId } })
        if (tx && tx.hasFeedback) {
             return NextResponse.json({ success: false, error: "Feedback already submitted for this visit" }, { status: 400 })
        }

        // Update the specific transaction explicitly marking feedback as complete
        await prisma.transaction.update({
            where: { id: transactionId },
            data: {
                hasFeedback: true,
                feedbackRating: rating,
                favoriteDishId: favoriteDishId || null
            }
        })
    }

    // Grant +5 Gamified Points
    const BONUS = 5
    await prisma.membership.update({
      where: { id: membership.id },
      data: { pointsBalance: { increment: BONUS } }
    })

    await prisma.transaction.create({
      data: {
        membershipId: membership.id,
        billAmount: 0,
        pointsAwarded: BONUS,
        type: "BONUS"
      }
    })

    return NextResponse.json({ success: true, pointsAwarded: BONUS })
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}
