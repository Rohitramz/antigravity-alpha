import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'

export async function POST(req: Request) {
  try {
    const { phone, billAmount } = await req.json()

    if (!phone || billAmount <= 0) {
      return NextResponse.json({ error: "Invalid input" }, { status: 400 })
    }

    // 1. Get the restaurant (Mocked for MVP: getting the first one)
    const restaurant = await prisma.restaurant.findFirst()
    if (!restaurant) {
      return NextResponse.json({ error: "No active restaurant found in system." }, { status: 500 })
    }

    // 2. Find or create user
    let user = await prisma.user.findUnique({
      where: { phoneNumber: phone }
    })

    if (!user) {
      user = await prisma.user.create({
        data: { phoneNumber: phone, name: "New Customer" }
      })
    }

    // 3. Find or create membership
    let membership = await prisma.membership.findUnique({
      where: {
        userId_restaurantId: { userId: user.id, restaurantId: restaurant.id }
      }
    })

    if (!membership) {
      membership = await prisma.membership.create({
        data: { userId: user.id, restaurantId: restaurant.id, pointsBalance: 0 }
      })
    }

    // 4. Calculate points based on restaurant rules
    // e.g., 10 points per 100 spent = factor of 0.1
    const factor = restaurant.pointsPerCurrencyUnit / restaurant.currencyUnit
    const pointsAwarded = Math.floor(billAmount * factor)

    if (pointsAwarded <= 0) {
        return NextResponse.json({ error: "Bill amount too low to earn points." }, { status: 400 })
    }

    // 5. Update Membership and create Transaction using a transaction
    const [updatedMembership, transaction] = await prisma.$transaction([
      prisma.membership.update({
        where: { id: membership.id },
        data: { pointsBalance: { increment: pointsAwarded } }
      }),
      prisma.transaction.create({
        data: {
          membershipId: membership.id,
          billAmount: billAmount,
          pointsAwarded: pointsAwarded
        }
      })
    ])

    return NextResponse.json({ 
      success: true, 
      pointsAwarded, 
      newBalance: updatedMembership.pointsBalance 
    }, { status: 200 })

  } catch (error: any) {
    console.error("Award Points Error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
