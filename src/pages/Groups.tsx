import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Menu, Users, Plus, Copy, Check, Trophy, LogIn, Trash2, Crown, ExternalLink } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { UserSidebar } from '@/components/UserSidebar';

interface Group {
  id: string;
  name: string;
  description: string | null;
  invite_code: string;
  admin_id: string;
  created_at: string;
  member_count: number;
  is_admin: boolean;
}

export default function Groups() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [showJoin, setShowJoin] = useState(false);
  const [createForm, setCreateForm] = useState({ name: '', description: '' });
  const [joinCode, setJoinCode] = useState('');
  const [creating, setCreating] = useState(false);
  const [joining, setJoining] = useState(false);
  const [copiedCode, setCopiedCode] = useState('');

  const { user } = useAuth();

  useEffect(() => { if (user) fetchGroups(); }, [user]);

  async function fetchGroups() {
    if (!user) return;
    setLoading(true);
    const { data: memberships } = await (supabase as any).from('group_members').select('group_id').eq('user_id', user.id);
    const { data: adminGroups } = await (supabase as any).from('groups').select('*').eq('admin_id', user.id);
    const memberGroupIds = (memberships || []).map((m: any) => m.group_id);
    const adminGroupIds = (adminGroups || []).map((g: any) => g.id);
    const allIds = [...new Set([...memberGroupIds, ...adminGroupIds])];
    if (allIds.length === 0) { setGroups([]); setLoading(false); return; }

    const { data: groupsData } = await (supabase as any).from('groups').select('*').in('id', allIds).order('created_at', { ascending: false });
    const enriched: Group[] = await Promise.all((groupsData || []).map(async (g: any) => {
      const { count } = await (supabase as any).from('group_members').select('*', { count: 'exact', head: true }).eq('group_id', g.id);
      return { ...g, member_count: count || 0, is_admin: g.admin_id === user.id };
    }));
    setGroups(enriched);
    setLoading(false);
  }

  async function handleCreate() {
    if (!createForm.name.trim()) { toast.error('Group name is required'); return; }
    if (!user) return;
    setCreating(true);
    try {
      const { error } = await (supabase as any).from('groups').insert({ name: createForm.name.trim(), description: createForm.description.trim() || null, admin_id: user.id });
      if (error) throw error;
      toast.success('Group created! 🎉');
      setShowCreate(false);
      setCreateForm({ name: '', description: '' });
      await fetchGroups();
    } catch (err: any) { toast.error(err.message || 'Failed to create group'); }
    finally { setCreating(false); }
  }

  async function handleJoin() {
    if (!joinCode.trim()) { toast.error('Enter an invite code'); return; }
    if (!user) return;
    setJoining(true);
    try {
      const { data: group, error: findError } = await (supabase as any).from('groups').select('id, name, admin_id').eq('invite_code', joinCode.trim().toUpperCase()).single();
      if (findError || !group) { toast.error('Group not found. Check the code and try again.'); setJoining(false); return; }
      if (group.admin_id === user.id) { toast.error("You're already the admin of this group!"); setJoining(false); return; }
      if (groups.some(g => g.id === group.id)) { toast.error('You are already in this group!'); setJoining(false); return; }

      const { error: joinError } = await (supabase as any).from('group_members').insert({ group_id: group.id, user_id: user.id });
      if (joinError) throw joinError;
      toast.success(`Joined "${group.name}"! 🙌`);
      setShowJoin(false);
      setJoinCode('');
      await fetchGroups();
    } catch (err: any) { toast.error(err.message || 'Failed to join group'); }
    finally { setJoining(false); }
  }

  async function handleLeave(group: Group) {
    if (group.is_admin) { toast.error('You are the admin. Delete the group first.'); return; }
    if (!confirm(`Leave "${group.name}"?`)) return;
    await (supabase as any).from('group_members').delete().eq('group_id', group.id).eq('user_id', user!.id);
    toast.success('Left the group');
    fetchGroups();
  }

  async function handleDelete(group: Group) {
    if (!confirm(`Delete group "${group.name}"? This cannot be undone.`)) return;
    await (supabase as any).from('groups').delete().eq('id', group.id);
    toast.success('Group deleted');
    fetchGroups();
  }

  function copyCode(code: string) {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(''), 2000);
    toast.success('Invite code copied!');
  }

  return (
    <div className="min-h-screen bg-background flex">
      <UserSidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <main className="flex-1 overflow-auto">
        <header className="sticky top-0 z-30 bg-background/80 backdrop-blur-xl border-b border-border">
          <div className="flex items-center justify-between px-4 md:px-8 h-16">
            <div className="flex items-center gap-4">
              <button className="lg:hidden p-2" onClick={() => setSidebarOpen(true)}><Menu className="w-6 h-6" /></button>
              <h1 className="font-display text-xl font-semibold flex items-center gap-2"><Users className="w-5 h-5" /> Study Groups</h1>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => setShowJoin(true)}><LogIn className="w-4 h-4 mr-2" /> Join</Button>
              <Button size="sm" onClick={() => setShowCreate(true)}><Plus className="w-4 h-4 mr-2" /> Create</Button>
            </div>
          </div>
        </header>

        <div className="p-4 md:p-8">
          {loading ? (
            <div className="flex justify-center py-24"><div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" /></div>
          ) : groups.length === 0 ? (
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
              className="bg-card rounded-2xl border border-border p-16 text-center max-w-lg mx-auto">
              <Users className="w-16 h-16 text-muted-foreground mx-auto mb-4 opacity-40" />
              <h2 className="font-display text-2xl font-bold mb-2">No Groups Yet</h2>
              <p className="text-muted-foreground mb-8">Create a study group or join one with an invite code.</p>
              <div className="flex gap-3 justify-center">
                <Button onClick={() => setShowCreate(true)}><Plus className="w-4 h-4 mr-2" /> Create Group</Button>
                <Button variant="outline" onClick={() => setShowJoin(true)}><LogIn className="w-4 h-4 mr-2" /> Join Group</Button>
              </div>
            </motion.div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {groups.map((group, idx) => (
                <motion.div key={group.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.06 }}
                  className="bg-card rounded-2xl border border-border p-6 flex flex-col gap-4">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center">
                        <Users className="w-6 h-6 text-primary" />
                      </div>
                      <div>
                        <div className="font-semibold flex items-center gap-2">
                          {group.name}
                          {group.is_admin && <Badge variant="secondary" className="text-xs"><Crown className="w-3 h-3 mr-1" />Admin</Badge>}
                        </div>
                        <div className="text-sm text-muted-foreground">{group.member_count + (group.is_admin ? 1 : 0)} members</div>
                      </div>
                    </div>
                    <Link to="/leaderboard"><Button variant="ghost" size="icon" title="View leaderboard"><ExternalLink className="w-4 h-4" /></Button></Link>
                  </div>

                  {group.description && <p className="text-sm text-muted-foreground">{group.description}</p>}

                  {group.is_admin && (
                    <div className="flex items-center gap-2 p-3 rounded-lg bg-muted">
                      <div className="flex-1">
                        <div className="text-xs text-muted-foreground mb-0.5">Invite Code</div>
                        <div className="font-mono font-bold tracking-widest">{group.invite_code}</div>
                      </div>
                      <Button variant="ghost" size="icon" onClick={() => copyCode(group.invite_code)}>
                        {copiedCode === group.invite_code ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                      </Button>
                    </div>
                  )}

                  <div className="flex gap-2 pt-2 border-t border-border mt-auto">
                    {group.is_admin ? (
                      <Button variant="destructive" size="sm" className="flex-1" onClick={() => handleDelete(group)}>
                        <Trash2 className="w-4 h-4 mr-1" /> Delete
                      </Button>
                    ) : (
                      <Button variant="outline" size="sm" className="flex-1" onClick={() => handleLeave(group)}>Leave</Button>
                    )}
                    <Link to="/leaderboard" className="flex-1">
                      <Button variant="secondary" size="sm" className="w-full"><Trophy className="w-4 h-4 mr-1" /> Rankings</Button>
                    </Link>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </main>

      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Study Group</DialogTitle>
            <DialogDescription>You'll become the admin and get an invite code to share.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div><Label>Group Name *</Label><Input value={createForm.name} onChange={e => setCreateForm(p => ({ ...p, name: e.target.value }))} placeholder="e.g. Marketing Masters 2025" /></div>
            <div><Label>Description (optional)</Label><Input value={createForm.description} onChange={e => setCreateForm(p => ({ ...p, description: e.target.value }))} placeholder="A short description..." /></div>
            <Button className="w-full" onClick={handleCreate} disabled={creating}>{creating ? 'Creating...' : 'Create Group'}</Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={showJoin} onOpenChange={setShowJoin}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Join a Group</DialogTitle>
            <DialogDescription>Enter the invite code shared by the group admin.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div><Label>Invite Code</Label><Input value={joinCode} onChange={e => setJoinCode(e.target.value.toUpperCase())} placeholder="e.g. A1B2C3D4" className="font-mono tracking-widest text-lg" maxLength={8} /></div>
            <Button className="w-full" onClick={handleJoin} disabled={joining}>{joining ? 'Joining...' : 'Join Group'}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
