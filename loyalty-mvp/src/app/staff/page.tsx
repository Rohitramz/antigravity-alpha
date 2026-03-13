"use client"

import { useState } from "react"
import { CheckCircle2, Gift, XCircle, Search } from "lucide-react"

export default function StaffPage() {
  const [activeTab, setActiveTab] = useState<"award" | "redeem">("award")
  const [phone, setPhone] = useState("")
  const [amount, setAmount] = useState("")
  const [redemptionCode, setRedemptionCode] = useState("")
  
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle")
  const [message, setMessage] = useState("")

  const handleAward = async (e: React.FormEvent) => {
    e.preventDefault()
    setStatus("loading")
    setMessage("")

    try {
      // In MVP, we mock the REST call that we will build soon
      const res = await fetch("/api/staff/award", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, billAmount: parseFloat(amount) })
      })

      const data = await res.json()
      if (res.ok) {
        setStatus("success")
        setMessage(`Success! Awarded ${data.pointsAwarded} points.`)
        setPhone("")
        setAmount("")
      } else {
        setStatus("error")
        setMessage(data.error || "Failed to award points.")
      }
    } catch (err) {
      setStatus("error")
      setMessage("Network error occurred.")
    }
  }

  const handleRedeem = async (e: React.FormEvent) => {
    e.preventDefault()
    setStatus("loading")
    setMessage("")

    try {
      const res = await fetch("/api/staff/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ redemptionCode })
      })

      const data = await res.json()
      if (res.ok) {
        setStatus("success")
        setMessage(`Code Valid! Hand over: ${data.rewardName}`)
        setRedemptionCode("")
      } else {
        setStatus("error")
        setMessage(data.error || "Invalid or used code.")
      }
    } catch (err) {
      setStatus("error")
      setMessage("Network error occurred.")
    }
  }

  return (
    <div className="min-h-screen bg-primary-50 p-6 md:p-12 font-sans flex items-center justify-center">
      <div className="w-full max-w-2xl">
        <div className="text-center mb-10">
          <h1 className="text-4xl font-bold text-primary-950 mb-2">Staff Portal</h1>
          <p className="text-primary-700">Enter bill amounts or redeem valid rewards</p>
        </div>

        <div className="card shadow-primary-500/10 border-primary-100">
          {/* Tabs */}
          <div className="flex p-1 bg-primary-100 rounded-2xl mb-8">
            <button 
              onClick={() => {setActiveTab("award"); setStatus("idle"); setMessage("");}}
              className={`flex-1 py-3 px-4 rounded-xl font-semibold transition-all text-lg ${activeTab === "award" ? "bg-white text-primary-800 shadow-sm" : "text-primary-600 hover:text-primary-800"}`}
            >
              Award Points
            </button>
            <button 
              onClick={() => {setActiveTab("redeem"); setStatus("idle"); setMessage("");}}
              className={`flex-1 py-3 px-4 rounded-xl font-semibold transition-all text-lg ${activeTab === "redeem" ? "bg-white text-primary-800 shadow-sm" : "text-primary-600 hover:text-primary-800"}`}
            >
              Redeem Reward
            </button>
          </div>

          {/* Status Message */}
          {status === "success" && (
            <div className="mb-6 p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-2xl flex items-center gap-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-600" />
              <p className="font-semibold text-lg">{message}</p>
            </div>
          )}
          {status === "error" && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 text-red-800 rounded-2xl flex items-center gap-3">
              <XCircle className="w-6 h-6 text-red-600" />
              <p className="font-semibold text-lg">{message}</p>
            </div>
          )}

          {/* Award Form */}
          {activeTab === "award" && (
            <form onSubmit={handleAward} className="space-y-6">
              <div>
                <label className="block text-primary-900 font-medium mb-2 pl-2">Customer Phone Number</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none">
                    <Search className="h-5 w-5 text-gray-400" />
                  </div>
                  <input 
                    type="tel" 
                    placeholder="e.g. 9876543210" 
                    required 
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="input-field pl-12 text-lg"
                  />
                </div>
              </div>
              
              <div>
                <label className="block text-primary-900 font-medium mb-2 pl-2">Bill Amount (₹)</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none">
                    <span className="text-gray-400 font-medium text-lg">₹</span>
                  </div>
                  <input 
                    type="number" 
                    placeholder="0.00" 
                    required 
                    min="1"
                    step="0.01"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="input-field pl-10 tracking-widest text-xl font-semibold"
                  />
                </div>
              </div>

              <button 
                type="submit" 
                disabled={status === "loading"}
                className="btn-primary w-full text-lg mt-4 shadow-primary-500/30"
              >
                {status === "loading" ? "Processing..." : "Award Points to Customer"}
              </button>
            </form>
          )}

          {/* Redeem Form */}
          {activeTab === "redeem" && (
            <form onSubmit={handleRedeem} className="space-y-6">
              <div>
                <label className="block text-primary-900 font-medium mb-2 pl-2">Reward Code / PIN</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none">
                    <Gift className="h-5 w-5 text-gray-400" />
                  </div>
                  <input 
                    type="text" 
                    placeholder="Enter 6-digit code" 
                    required 
                    maxLength={10}
                    value={redemptionCode}
                    onChange={(e) => setRedemptionCode(e.target.value.toUpperCase())}
                    className="input-field pl-12 text-center tracking-[0.5em] text-2xl font-bold uppercase"
                  />
                </div>
              </div>

              <button 
                type="submit" 
                disabled={status === "loading" || redemptionCode.length < 4}
                className="btn-primary w-full text-lg mt-4 bg-gray-900 hover:bg-black shadow-gray-900/20"
              >
                {status === "loading" ? "Verifying..." : "Verify & Deduct Points"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
