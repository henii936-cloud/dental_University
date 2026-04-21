import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Menu, Trophy, Users, Target, Flame, Crown, Medal, Star, TrendingUp } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Badge } from '@/components/ui/badge';
import { UserSidebar } from '@/components/UserSidebar';

interface LeaderboardEntry {
  user_id: string;
  total_points: number;
  correct_count: number;
  wrong_count: number;
  total_attempts: number;
  accuracy: number;
  best_streak: number;
  full_name: string;
}

interface UserGroup {
  id: string;
  name: string;
  invite_code: string;
  admin_id: string;
  member_count: number;
}

const getRankIcon = (rank: number) => {
  if (rank === 1) return <Crown className="w-5 h-5 text-yellow-400" />;
  if (rank === 2) return <Medal className="w-5 h-5 text-slate-400" />;
  if (rank === 3) return <Medal className="w-5 h-5 text-amber-600" />;
  return <span className="w-5 h-5 flex items-center justify-center text-sm font-bold text-muted-foreground">#{rank}</span>;
};

const getRankStyle = (rank: number) => {
  if (rank === 1) return 'bg-gradient-to-r from-yellow-500/10 to-amber-500/10 border-yellow-500/30';
  if (rank === 2) return 'bg-gradient-to-r from-slate-400/10 to-slate-500/10 border-slate-400/30';
  if (rank === 3) return 'bg-gradient-to-r from-amber-600/10 to-orange-500/10 border-amber-600/30';
  return 'bg-card border-border';
};

export default function Leaderboard() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'global' | 'groups'>('global');
  const [globalLeaderboard, setGlobalLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [myGroups, setMyGroups] = useState<UserGroup[]>([]);
  const [selectedGroup, setSelectedGroup] = useState<UserGroup | null>(null);
  const [groupLeaderboard, setGroupLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [myStats, setMyStats] = useState<LeaderboardEntry | null>(null);
  const [myRank, setMyRank] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  const { user, profile } = useAuth();

  useEffect(() => {
    fetchGlobalLeaderboard();
    if (user) fetchMyGroups();
  }, [user]);

  async function fetchGlobalLeaderboard() {
    setLoading(true);
    const { data: stats } = await (supabase as any)
      .from('user_stats').select('*').order('total_points', { ascending: false }).limit(50);

    if (!stats || stats.length === 0) { setLoading(false); return; }

    const userIds = stats.map((s: any) => s.user_id);
    const { data: profiles } = await supabase.from('profiles').select('user_id, full_name').in('user_id', userIds);
    const profileMap: Record<string, any> = {};
    (profiles || []).forEach((p: any) => { profileMap[p.user_id] = p; });

    const entries: LeaderboardEntry[] = stats.map((s: any) => ({
      ...s,
      full_name: profileMap[s.user_id]?.full_name || 'Anonymous',
    }));
    setGlobalLeaderboard(entries);

    if (user) {
      const myIdx = entries.findIndex(e => e.user_id === user.id);
      if (myIdx !== -1) { setMyStats(entries[myIdx]); setMyRank(myIdx + 1); }
      else {
        const { data: myStat } = await (supabase as any).from('user_stats').select('*').eq('user_id', user.id).single();
        if (myStat) setMyStats({ ...myStat, full_name: profile?.full_name || 'You' });
      }
    }
    setLoading(false);
  }

  async function fetchMyGroups() {
    if (!user) return;
    const { data: memberships } = await (supabase as any).from('group_members').select('group_id').eq('user_id', user.id);
    const { data: adminGroups } = await (supabase as any).from('groups').select('*').eq('admin_id', user.id);
    const memberGroupIds = (memberships || []).map((m: any) => m.group_id);
    const adminGroupIds = (adminGroups || []).map((g: any) => g.id);
    const allIds = [...new Set([...memberGroupIds, ...adminGroupIds])];
    if (allIds.length === 0) { setMyGroups([]); return; }

    const { data: groups } = await (supabase as any).from('groups').select('*').in('id', allIds);
    const enriched: UserGroup[] = await Promise.all((groups || []).map(async (g: any) => {
      const { count } = await (supabase as any).from('group_members').select('*', { count: 'exact', head: true }).eq('group_id', g.id);
      return { ...g, member_count: count || 0 };
    }));
    setMyGroups(enriched);
  }

  async function fetchGroupLeaderboard(group: UserGroup) {
    setSelectedGroup(group);
    const { data: members } = await (supabase as any).from('group_members').select('user_id').eq('group_id', group.id);
    const { data: adminOf } = await (supabase as any).from('groups').select('admin_id').eq('id', group.id).single();
    const memberIds = [...new Set([...(members || []).map((m: any) => m.user_id), adminOf?.admin_id].filter(Boolean))];
    if (memberIds.length === 0) { setGroupLeaderboard([]); return; }

    const { data: stats } = await (supabase as any).from('user_stats').select('*').in('user_id', memberIds).order('total_points', { ascending: false });
    const { data: profiles } = await supabase.from('profiles').select('user_id, full_name').in('user_id', memberIds);
    const profileMap: Record<string, any> = {};
    (profiles || []).forEach((p: any) => { profileMap[p.user_id] = p; });
    setGroupLeaderboard((stats || []).map((s: any) => ({ ...s, full_name: profileMap[s.user_id]?.full_name || 'Member' })));
  }

  const renderTable = (entries: LeaderboardEntry[]) => (
    <div className="space-y-2">
      {entries.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <Trophy className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p>No data yet. Complete some exams to appear here!</p>
        </div>
      ) : entries.map((entry, idx) => (
        <motion.div key={entry.user_id} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: idx * 0.03 }}
          className={`flex items-center gap-4 p-4 rounded-xl border transition-all ${getRankStyle(idx + 1)} ${entry.user_id === user?.id ? 'ring-2 ring-primary' : ''}`}>
          <div className="w-8 flex items-center justify-center flex-shrink-0">{getRankIcon(idx + 1)}</div>
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center flex-shrink-0">
            <span className="text-sm font-bold text-white">{entry.full_name.slice(0, 2).toUpperCase()}</span>
          </div>
          <div className="flex-1 min-w-0">
            <div className="font-semibold truncate flex items-center gap-2">
              {entry.full_name}
              {entry.user_id === user?.id && <Badge variant="secondary" className="text-xs">You</Badge>}
            </div>
            <div className="text-xs text-muted-foreground flex items-center gap-3">
              <span className="flex items-center gap-1"><Flame className="w-3 h-3 text-orange-400" />{entry.best_streak} streak</span>
              <span>{entry.total_attempts} answered</span>
            </div>
          </div>
          <div className="hidden sm:flex items-center gap-6 text-sm">
            <div className="text-center"><div className="font-semibold text-green-500">{entry.correct_count}</div><div className="text-xs text-muted-foreground">Correct</div></div>
            <div className="text-center"><div className="font-semibold text-destructive">{entry.wrong_count}</div><div className="text-xs text-muted-foreground">Wrong</div></div>
            <div className="text-center"><div className="font-semibold text-primary">{Number(entry.accuracy).toFixed(1)}%</div><div className="text-xs text-muted-foreground">Accuracy</div></div>
          </div>
          <div className="text-right flex-shrink-0">
            <div className="font-bold text-lg text-amber-500">{Number(entry.total_points).toFixed(1)}</div>
            <div className="text-xs text-muted-foreground">pts</div>
          </div>
        </motion.div>
      ))}
    </div>
  );

  return (
    <div className="min-h-screen bg-background flex">
      <UserSidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <main className="flex-1 overflow-auto">
        <header className="sticky top-0 z-30 bg-background/80 backdrop-blur-xl border-b border-border">
          <div className="flex items-center justify-between px-4 md:px-8 h-16">
            <div className="flex items-center gap-4">
              <button className="lg:hidden p-2" onClick={() => setSidebarOpen(true)}><Menu className="w-6 h-6" /></button>
              <h1 className="font-display text-xl font-semibold flex items-center gap-2"><Trophy className="w-5 h-5 text-amber-500" /> Leaderboard</h1>
            </div>
            <Link to="/groups"><Button variant="outline" size="sm"><Users className="w-4 h-4 mr-2" /> My Groups</Button></Link>
          </div>
        </header>

        <div className="p-4 md:p-8">
          {/* My Stats Banner */}
          {myStats && (
            <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
              {[
                { label: 'Global Rank', value: myRank ? `#${myRank}` : '—', icon: Crown, color: 'text-amber-500' },
                { label: 'Total Points', value: Number(myStats.total_points).toFixed(1), icon: Star, color: 'text-primary' },
                { label: 'Accuracy', value: `${Number(myStats.accuracy).toFixed(1)}%`, icon: Target, color: 'text-green-500' },
                { label: 'Best Streak', value: myStats.best_streak.toString(), icon: Flame, color: 'text-orange-500' },
              ].map(({ label, value, icon: Icon, color }) => (
                <div key={label} className="bg-card rounded-2xl border border-border p-4">
                  <div className="flex items-center gap-2 mb-1"><Icon className={`w-4 h-4 ${color}`} /><span className="text-xs text-muted-foreground">{label}</span></div>
                  <div className={`text-2xl font-bold font-display ${color}`}>{value}</div>
                </div>
              ))}
            </motion.div>
          )}

          {/* Tabs */}
          <div className="flex gap-2 mb-6">
            {(['global', 'groups'] as const).map(tab => (
              <button key={tab} onClick={() => setActiveTab(tab)}
                className={`px-4 py-2 rounded-lg font-medium text-sm transition-all ${activeTab === tab ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-muted/80'}`}>
                {tab === 'global' ? '🌍 Global' : '👥 My Groups'}
              </button>
            ))}
          </div>

          {activeTab === 'global' && (
            <div className="bg-card rounded-2xl border border-border overflow-hidden">
              <div className="p-6 border-b border-border flex items-center justify-between">
                <div><h2 className="font-display text-xl font-semibold">Global Rankings</h2><p className="text-sm text-muted-foreground mt-1">Top students ranked by total points</p></div>
                <TrendingUp className="w-5 h-5 text-muted-foreground" />
              </div>
              <div className="p-4">{loading ? <div className="flex justify-center py-12"><div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" /></div> : renderTable(globalLeaderboard)}</div>
            </div>
          )}

          {activeTab === 'groups' && (
            <div>
              {myGroups.length === 0 ? (
                <div className="bg-card rounded-2xl border border-border p-12 text-center">
                  <Users className="w-12 h-12 text-muted-foreground mx-auto mb-4 opacity-50" />
                  <h3 className="font-semibold text-lg mb-2">No Groups Yet</h3>
                  <p className="text-muted-foreground mb-6">Join or create a study group to compete with friends!</p>
                  <Link to="/groups"><Button><Users className="w-4 h-4 mr-2" /> Go to Groups</Button></Link>
                </div>
              ) : (
                <div className="grid md:grid-cols-3 gap-6">
                  <div className="md:col-span-1 space-y-3">
                    <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wider mb-3">Your Groups</h3>
                    {myGroups.map(group => (
                      <button key={group.id} onClick={() => fetchGroupLeaderboard(group)}
                        className={`w-full text-left p-4 rounded-xl border transition-all ${selectedGroup?.id === group.id ? 'border-primary bg-primary/5' : 'border-border bg-card hover:border-primary/50'}`}>
                        <div className="font-semibold">{group.name}</div>
                        <div className="text-xs text-muted-foreground">{group.member_count} members</div>
                      </button>
                    ))}
                  </div>
                  <div className="md:col-span-2 bg-card rounded-2xl border border-border overflow-hidden">
                    {selectedGroup ? (
                      <>
                        <div className="p-6 border-b border-border"><h2 className="font-display text-xl font-semibold">{selectedGroup.name}</h2><p className="text-sm text-muted-foreground">Group Rankings</p></div>
                        <div className="p-4">{renderTable(groupLeaderboard)}</div>
                      </>
                    ) : (
                      <div className="flex items-center justify-center h-full min-h-[300px] text-muted-foreground">
                        <div className="text-center"><Trophy className="w-10 h-10 mx-auto mb-2 opacity-30" /><p>Select a group to view its leaderboard</p></div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
