import { useState } from "react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  GraduationCap, Home, BookOpen, BarChart3, CreditCard, Settings, LogOut,
  Menu, X, Shield, Users, Link2, Copy, DollarSign, ArrowDownToLine, Check, Wallet
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useAdmin } from "@/hooks/useAdmin";
import { useReferrals } from "@/hooks/useReferrals";
import { toast } from "sonner";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from "@/components/ui/select";

export default function Referrals() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { profile, signOut } = useAuth();
  const { isAdmin } = useAdmin();
  const navigate = useNavigate();
  const {
    referrals, balance, commissions, payouts, loading,
    referralLink, referralCode, totalReferrals, registeredReferrals, paidReferrals,
    requestPayout, refetch
  } = useReferrals();

  const [copied, setCopied] = useState(false);
  const [payoutOpen, setPayoutOpen] = useState(false);
  const [payoutAmount, setPayoutAmount] = useState("");
  const [payoutType, setPayoutType] = useState<"withdrawal" | "credit">("withdrawal");
  const [payoutLoading, setPayoutLoading] = useState(false);

  const copyLink = () => {
    navigator.clipboard.writeText(referralLink);
    setCopied(true);
    toast.success("Referral link copied!");
    setTimeout(() => setCopied(false), 2000);
  };

  const handlePayout = async () => {
    const amount = parseFloat(payoutAmount);
    if (!amount || amount <= 0) { toast.error("Enter a valid amount"); return; }
    setPayoutLoading(true);
    const { error } = await requestPayout(amount, payoutType);
    setPayoutLoading(false);
    if (error) { toast.error(error); return; }
    toast.success("Payout request submitted!");
    setPayoutOpen(false);
    setPayoutAmount("");
  };

  const displayName = profile?.full_name || "Student";
  const initials = displayName.split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2);
  const streamLabel = profile?.stream?.replace(/_/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase()) || "Student";

  const navItems = [
    { icon: Home, label: "Dashboard", href: "/dashboard" },
    { icon: BookOpen, label: "My Exams", href: "/exams" },
    { icon: BarChart3, label: "Performance", href: "/performance" },
    { icon: CreditCard, label: "Payments", href: "/payments" },
    { icon: Users, label: "Referrals", href: "/referrals", active: true },
    { icon: Settings, label: "Settings", href: "/settings" },
    ...(isAdmin ? [{ icon: Shield, label: "Admin Panel", href: "/admin" }] : []),
  ];

  const stats = [
    { label: "Total Referrals", value: totalReferrals, icon: Users, color: "text-accent" },
    { label: "Registered", value: registeredReferrals, icon: Users, color: "text-yellow-500" },
    { label: "Paid", value: paidReferrals, icon: Check, color: "text-green-500" },
    { label: "Earnings", value: `${balance.total_earned.toFixed(2)} Birr`, icon: DollarSign, color: "text-accent" },
  ];

  return (
    <div className="min-h-screen bg-background flex">
      {sidebarOpen && <div className="fixed inset-0 bg-foreground/20 backdrop-blur-sm z-40 lg:hidden" onClick={() => setSidebarOpen(false)} />}

      <aside className={`fixed lg:static inset-y-0 left-0 z-50 w-72 bg-card border-r border-border transform transition-transform duration-300 ${sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}>
        <div className="flex flex-col h-full">
          <div className="flex items-center justify-between p-6 border-b border-border">
            <Link to="/" className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-accent flex items-center justify-center">
                <GraduationCap className="w-6 h-6 text-primary-foreground" />
              </div>
              <span className="font-display font-bold text-xl">MockPrep</span>
            </Link>
            <button className="lg:hidden p-2" onClick={() => setSidebarOpen(false)}><X className="w-5 h-5" /></button>
          </div>
          <nav className="flex-1 p-4 space-y-1">
            {navItems.map(item => (
              <Link key={item.label} to={item.href} className={`flex items-center gap-3 px-4 py-3 rounded-xl font-medium transition-all ${item.active ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}>
                <item.icon className="w-5 h-5" />{item.label}
              </Link>
            ))}
          </nav>
          <div className="p-4 border-t border-border">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-accent/20 flex items-center justify-center">
                <span className="font-semibold text-accent">{initials}</span>
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-semibold truncate">{displayName}</div>
                <div className="text-sm text-muted-foreground truncate">{streamLabel}</div>
              </div>
            </div>
            <Button variant="ghost" className="w-full justify-start text-muted-foreground" onClick={() => { signOut(); navigate('/'); }}>
              <LogOut className="w-5 h-5 mr-3" />Sign Out
            </Button>
          </div>
        </div>
      </aside>

      <main className="flex-1 overflow-auto">
        <header className="sticky top-0 z-30 bg-background/80 backdrop-blur-xl border-b border-border">
          <div className="flex items-center justify-between px-4 md:px-8 h-16">
            <div className="flex items-center gap-4">
              <button className="lg:hidden p-2" onClick={() => setSidebarOpen(true)}><Menu className="w-6 h-6" /></button>
              <h1 className="font-display text-xl font-bold">Referrals</h1>
            </div>
          </div>
        </header>

        <div className="p-4 md:p-8 space-y-6">
          {/* Referral Link */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="bg-gradient-to-r from-primary via-primary/90 to-accent rounded-2xl p-6 text-primary-foreground">
            <div className="flex items-center gap-2 mb-2">
              <Link2 className="w-5 h-5" />
              <h2 className="font-display text-lg font-bold">Your Referral Link</h2>
            </div>
            <p className="text-primary-foreground/80 text-sm mb-4">Share this link and earn 20% commission on every payment your referrals make!</p>
            <div className="flex gap-2">
              <Input value={referralLink} readOnly className="bg-white/20 border-white/30 text-primary-foreground placeholder:text-primary-foreground/50 flex-1" />
              <Button onClick={copyLink} className="bg-white text-primary hover:bg-white/90 shrink-0">
                {copied ? <Check className="w-4 h-4 mr-1" /> : <Copy className="w-4 h-4 mr-1" />}
                {copied ? "Copied" : "Copy"}
              </Button>
            </div>
            <p className="text-xs text-primary-foreground/60 mt-2">Code: {referralCode}</p>
          </motion.div>

          {/* Stats */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {stats.map((stat, i) => (
              <motion.div key={stat.label} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }} className="bg-card rounded-2xl p-5 border border-border">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 rounded-xl bg-accent/10 flex items-center justify-center">
                    <stat.icon className={`w-5 h-5 ${stat.color}`} />
                  </div>
                </div>
                <div className="font-display text-2xl font-bold mb-1">{typeof stat.value === 'number' ? stat.value : stat.value}</div>
                <div className="text-sm text-muted-foreground">{stat.label}</div>
              </motion.div>
            ))}
          </div>

          {/* Balance & Payout */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="bg-card rounded-2xl p-6 border border-border">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Wallet className="w-5 h-5 text-accent" />
                <h2 className="font-display text-lg font-semibold">Your Wallet</h2>
              </div>
              <Button onClick={() => setPayoutOpen(true)} disabled={balance.available_balance <= 0}>
                <ArrowDownToLine className="w-4 h-4 mr-2" />Request Payout
              </Button>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div><p className="text-sm text-muted-foreground">Available</p><p className="text-xl font-bold text-green-500">{balance.available_balance.toFixed(2)} Birr</p></div>
              <div><p className="text-sm text-muted-foreground">Total Earned</p><p className="text-xl font-bold">{balance.total_earned.toFixed(2)} Birr</p></div>
              <div><p className="text-sm text-muted-foreground">Withdrawn</p><p className="text-xl font-bold">{balance.total_withdrawn.toFixed(2)} Birr</p></div>
              <div><p className="text-sm text-muted-foreground">Credits Used</p><p className="text-xl font-bold">{balance.total_credits_used.toFixed(2)} Birr</p></div>
            </div>
          </motion.div>

          <div className="grid lg:grid-cols-2 gap-6">
            {/* Referrals List */}
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="bg-card rounded-2xl p-6 border border-border">
              <h2 className="font-display text-lg font-semibold mb-4">Your Referrals</h2>
              {loading ? <p className="text-sm text-muted-foreground">Loading...</p> : referrals.length === 0 ? (
                <p className="text-sm text-muted-foreground">No referrals yet. Share your link to start earning!</p>
              ) : (
                <div className="space-y-3 max-h-80 overflow-y-auto">
                  {referrals.map((ref: any) => (
                    <div key={ref.id} className="flex items-center justify-between p-3 rounded-xl bg-muted/50">
                      <div>
                        <p className="font-medium text-sm">{ref.referred_profile?.full_name || 'User'}</p>
                        <p className="text-xs text-muted-foreground">{ref.referred_profile?.email || ''}</p>
                      </div>
                      <Badge variant={ref.status === 'paid' ? 'default' : 'secondary'}>
                        {ref.status === 'paid' ? 'Paid' : 'Registered'}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </motion.div>

            {/* Payout History */}
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }} className="bg-card rounded-2xl p-6 border border-border">
              <h2 className="font-display text-lg font-semibold mb-4">Payout History</h2>
              {payouts.length === 0 ? (
                <p className="text-sm text-muted-foreground">No payouts yet.</p>
              ) : (
                <div className="space-y-3 max-h-80 overflow-y-auto">
                  {payouts.map((p) => (
                    <div key={p.id} className="flex items-center justify-between p-3 rounded-xl bg-muted/50">
                      <div>
                        <p className="font-medium text-sm">{Number(p.amount).toFixed(2)} Birr</p>
                        <p className="text-xs text-muted-foreground capitalize">{p.type} • {new Date(p.created_at).toLocaleDateString()}</p>
                      </div>
                      <Badge variant={p.status === 'paid' ? 'default' : p.status === 'approved' ? 'secondary' : 'outline'}>
                        {p.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          </div>
        </div>
      </main>

      {/* Payout Dialog */}
      <Dialog open={payoutOpen} onOpenChange={setPayoutOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Request Payout</DialogTitle>
            <DialogDescription>Available: {balance.available_balance.toFixed(2)} Birr</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Amount (Birr)</Label>
              <Input type="number" value={payoutAmount} onChange={e => setPayoutAmount(e.target.value)} placeholder="Enter amount" max={balance.available_balance} />
            </div>
            <div className="space-y-2">
              <Label>Payout Type</Label>
              <Select value={payoutType} onValueChange={(v: any) => setPayoutType(v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="withdrawal">Bank Transfer</SelectItem>
                  <SelectItem value="credit">Exam Credit</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPayoutOpen(false)}>Cancel</Button>
            <Button onClick={handlePayout} disabled={payoutLoading}>
              {payoutLoading ? "Submitting..." : "Submit Request"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
