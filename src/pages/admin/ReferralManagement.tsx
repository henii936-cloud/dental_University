import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Users, DollarSign, Search, Check, X, AlertTriangle, Clock } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { StatsCard } from "@/components/admin/StatsCard";

export default function ReferralManagement() {
  const [tab, setTab] = useState<'referrals' | 'payouts'>('referrals');
  const [referrals, setReferrals] = useState<any[]>([]);
  const [payouts, setPayouts] = useState<any[]>([]);
  const [stats, setStats] = useState({ total: 0, registered: 0, paid: 0, totalCommission: 0, pendingPayouts: 0 });
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [profileMap, setProfileMap] = useState<Record<string, { full_name: string; email: string }>>({});

  const fetchData = async () => {
    setLoading(true);
    const [refRes, payRes, commRes, profRes] = await Promise.all([
      supabase.from('referrals').select('*').order('created_at', { ascending: false }),
      supabase.from('payouts').select('*').order('created_at', { ascending: false }),
      supabase.from('commissions').select('amount'),
      supabase.from('profiles').select('user_id, full_name, email'),
    ]);

    const refs = refRes.data || [];
    const pays = payRes.data || [];
    const comms = commRes.data || [];
    const profiles = profRes.data || [];

    const pMap: Record<string, { full_name: string; email: string }> = {};
    profiles.forEach((p: any) => { pMap[p.user_id] = { full_name: p.full_name, email: p.email }; });
    setProfileMap(pMap);

    setReferrals(refs);
    setPayouts(pays);
    setStats({
      total: refs.length,
      registered: refs.filter((r: any) => r.status === 'registered').length,
      paid: refs.filter((r: any) => r.status === 'paid').length,
      totalCommission: comms.reduce((s: number, c: any) => s + Number(c.amount), 0),
      pendingPayouts: pays.filter((p: any) => p.status === 'pending').length,
    });
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, []);

  const updatePayoutStatus = async (id: string, status: string) => {
    const { data: { user } } = await supabase.auth.getUser();
    const { error } = await supabase.from('payouts').update({
      status,
      reviewed_by: user?.id,
      reviewed_at: new Date().toISOString(),
    }).eq('id', id);

    if (error) { toast.error(error.message); return; }
    toast.success(`Payout ${status}`);
    fetchData();
  };

  const filteredReferrals = referrals.filter((r: any) => {
    if (filter !== 'all' && r.status !== filter) return false;
    if (search) {
      const s = search.toLowerCase();
      const referrer = profileMap[r.referrer_id];
      const referred = profileMap[r.referred_user_id];
      return (referrer?.full_name?.toLowerCase().includes(s) ||
              referred?.full_name?.toLowerCase().includes(s) ||
              referrer?.email?.toLowerCase().includes(s) ||
              referred?.email?.toLowerCase().includes(s));
    }
    return true;
  });

  return (
    <AdminLayout title="Referral Management">
      <div className="p-4 md:p-8 space-y-6">
        <h1 className="font-display text-2xl font-bold">Referral Management</h1>

        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <StatsCard label="Total Referrals" value={stats.total} icon={Users} />
          <StatsCard label="Registered" value={stats.registered} icon={Users} />
          <StatsCard label="Paid" value={stats.paid} icon={Check} />
          <StatsCard label="Total Commission" value={`${stats.totalCommission.toFixed(2)} Birr`} icon={DollarSign} />
          <StatsCard label="Pending Payouts" value={stats.pendingPayouts} icon={DollarSign} />
        </div>

        {/* Tabs */}
        <div className="flex gap-2">
          <Button variant={tab === 'referrals' ? 'default' : 'outline'} onClick={() => setTab('referrals')}>Referrals</Button>
          <Button variant={tab === 'payouts' ? 'default' : 'outline'} onClick={() => setTab('payouts')}>Payouts</Button>
        </div>

        {tab === 'referrals' && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="bg-card rounded-2xl border border-border">
            <div className="p-4 flex flex-wrap gap-3 border-b border-border">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input placeholder="Search users..." className="pl-10" value={search} onChange={e => setSearch(e.target.value)} />
              </div>
              <Select value={filter} onValueChange={setFilter}>
                <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All</SelectItem>
                  <SelectItem value="registered">Registered</SelectItem>
                  <SelectItem value="paid">Paid</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left p-4 font-medium text-muted-foreground">Referrer</th>
                    <th className="text-left p-4 font-medium text-muted-foreground">Referred User</th>
                    <th className="text-left p-4 font-medium text-muted-foreground">Status</th>
                    <th className="text-left p-4 font-medium text-muted-foreground">Fraud</th>
                    <th className="text-left p-4 font-medium text-muted-foreground">Expires</th>
                    <th className="text-left p-4 font-medium text-muted-foreground">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan={6} className="p-4 text-center text-muted-foreground">Loading...</td></tr>
                  ) : filteredReferrals.length === 0 ? (
                    <tr><td colSpan={6} className="p-4 text-center text-muted-foreground">No referrals found</td></tr>
                  ) : filteredReferrals.map((r: any) => {
                    const flags = Array.isArray(r.fraud_flags) ? r.fraud_flags : [];
                    const isExpired = r.expires_at && new Date(r.expires_at) < new Date();
                    return (
                      <tr key={r.id} className={`border-b border-border hover:bg-muted/50 ${flags.length > 0 ? 'bg-destructive/5' : ''}`}>
                        <td className="p-4">
                          <p className="font-medium">{profileMap[r.referrer_id]?.full_name || 'Unknown'}</p>
                          <p className="text-xs text-muted-foreground">{profileMap[r.referrer_id]?.email}</p>
                        </td>
                        <td className="p-4">
                          <p className="font-medium">{profileMap[r.referred_user_id]?.full_name || 'Unknown'}</p>
                          <p className="text-xs text-muted-foreground">{profileMap[r.referred_user_id]?.email}</p>
                        </td>
                        <td className="p-4">
                          <Badge variant={r.status === 'paid' ? 'default' : 'secondary'}>{r.status}</Badge>
                        </td>
                        <td className="p-4">
                          {flags.length > 0 ? (
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger>
                                  <Badge variant="destructive" className="gap-1">
                                    <AlertTriangle className="w-3 h-3" />
                                    {flags.length} flag{flags.length > 1 ? 's' : ''}
                                  </Badge>
                                </TooltipTrigger>
                                <TooltipContent>
                                  <ul className="text-xs space-y-1">
                                    {flags.map((f: string, i: number) => (
                                      <li key={i}>• {f.replace(/_/g, ' ')}</li>
                                    ))}
                                  </ul>
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          ) : (
                            <Badge variant="outline" className="text-muted-foreground">Clean</Badge>
                          )}
                        </td>
                        <td className="p-4">
                          {r.expires_at ? (
                            <span className={`text-xs flex items-center gap-1 ${isExpired ? 'text-destructive' : 'text-muted-foreground'}`}>
                              <Clock className="w-3 h-3" />
                              {isExpired ? 'Expired' : new Date(r.expires_at).toLocaleDateString()}
                            </span>
                          ) : '-'}
                        </td>
                        <td className="p-4 text-muted-foreground">{new Date(r.created_at).toLocaleDateString()}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </motion.div>
        )}

        {tab === 'payouts' && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="bg-card rounded-2xl border border-border">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left p-4 font-medium text-muted-foreground">User</th>
                    <th className="text-left p-4 font-medium text-muted-foreground">Amount</th>
                    <th className="text-left p-4 font-medium text-muted-foreground">Type</th>
                    <th className="text-left p-4 font-medium text-muted-foreground">Status</th>
                    <th className="text-left p-4 font-medium text-muted-foreground">Date</th>
                    <th className="text-left p-4 font-medium text-muted-foreground">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {payouts.length === 0 ? (
                    <tr><td colSpan={6} className="p-4 text-center text-muted-foreground">No payouts</td></tr>
                  ) : payouts.map((p: any) => (
                    <tr key={p.id} className="border-b border-border hover:bg-muted/50">
                      <td className="p-4">
                        <p className="font-medium">{profileMap[p.user_id]?.full_name || 'Unknown'}</p>
                        <p className="text-xs text-muted-foreground">{profileMap[p.user_id]?.email}</p>
                      </td>
                      <td className="p-4 font-medium">{Number(p.amount).toFixed(2)} Birr</td>
                      <td className="p-4 capitalize">{p.type}</td>
                      <td className="p-4"><Badge variant={p.status === 'paid' ? 'default' : p.status === 'approved' ? 'secondary' : 'outline'}>{p.status}</Badge></td>
                      <td className="p-4 text-muted-foreground">{new Date(p.created_at).toLocaleDateString()}</td>
                      <td className="p-4">
                        {p.status === 'pending' && (
                          <div className="flex gap-2">
                            <Button size="sm" variant="outline" onClick={() => updatePayoutStatus(p.id, 'approved')}>
                              <Check className="w-3 h-3 mr-1" />Approve
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => updatePayoutStatus(p.id, 'paid')}>
                              <DollarSign className="w-3 h-3 mr-1" />Mark Paid
                            </Button>
                          </div>
                        )}
                        {p.status === 'approved' && (
                          <Button size="sm" variant="outline" onClick={() => updatePayoutStatus(p.id, 'paid')}>
                            <DollarSign className="w-3 h-3 mr-1" />Mark Paid
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </motion.div>
        )}
      </div>
    </AdminLayout>
  );
}
