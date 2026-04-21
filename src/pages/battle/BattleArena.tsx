import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Swords, Clock, Check, X, Trophy, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';

const BASE_PTS: Record<string, number> = { easy: 10, medium: 12, hard: 15 };
const MAX_SPEED_BONUS = 5;
const K_FACTOR = 32;

interface Battle {
  id: string; mode: string; status: string; difficulty: string;
  question_count: number; time_per_question: number;
  current_question_index: number; current_question_started_at: string | null;
}
interface BattlePlayer {
  user_id: string; score: number; correct_count: number;
  wrong_count: number; is_ready: boolean; elo_change: number;
}
interface BattleQ {
  question_index: number;
  exam_questions: { id: string; question: string; option_a: string; option_b: string; option_c: string; option_d: string; correct_answer: string };
}

type Phase = 'loading' | 'waiting' | 'countdown' | 'playing' | 'results';

export default function BattleArena() {
  const { id: battleId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, profile } = useAuth();

  const [battle, setBattle] = useState<Battle | null>(null);
  const [questions, setQuestions] = useState<BattleQ[]>([]);
  const [players, setPlayers] = useState<BattlePlayer[]>([]);
  const [phase, setPhase] = useState<Phase>('loading');
  const [countdown, setCountdown] = useState(3);
  const [timeLeft, setTimeLeft] = useState(15);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [answerResult, setAnswerResult] = useState<{ correct: boolean; points: number } | null>(null);

  const isMasterRef = useRef(false);
  const advancingRef = useRef(false);
  const qStartRef = useRef<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const battleRef = useRef<Battle | null>(null);
  const channelRef = useRef<any>(null);

  const myPlayer = players.find(p => p.user_id === user?.id);
  const opponent = players.find(p => p.user_id !== user?.id);
  const currentQ = questions.find(q => q.question_index === (battleRef.current?.current_question_index ?? 0));

  /* ── Load initial data ── */
  useEffect(() => {
    if (!user || !battleId) return;
    loadAll();
    return () => { clearTimer(); channelRef.current?.unsubscribe(); };
  }, [user, battleId]);

  async function loadAll() {
    if (!battleId || !user) return;
    const [bRes, qRes, pRes] = await Promise.all([
      (supabase as any).from('battles').select('*').eq('id', battleId).single(),
      (supabase as any).from('battle_questions')
        .select('question_index, exam_questions(id,question,option_a,option_b,option_c,option_d,correct_answer)')
        .eq('battle_id', battleId).order('question_index'),
      (supabase as any).from('battle_players').select('*').eq('battle_id', battleId),
    ]);

    if (bRes.data) { setBattle(bRes.data); battleRef.current = bRes.data; }
    if (qRes.data) setQuestions(qRes.data);
    if (pRes.data) {
      setPlayers(pRes.data);
      const ids: string[] = pRes.data.map((p: any) => p.user_id).sort();
      isMasterRef.current = ids[0] === user.id;
    }

    subscribeRealtime();
    setPhase('waiting');

    // Mark self ready
    await (supabase as any).from('battle_players')
      .update({ is_ready: true }).eq('battle_id', battleId).eq('user_id', user.id);

    checkBothReady();
  }

  /* ── Realtime subscriptions ── */
  function subscribeRealtime() {
    if (!battleId) return;
    channelRef.current = supabase
      .channel(`arena-${battleId}`)
      .on('postgres_changes', {
        event: 'UPDATE', schema: 'public', table: 'battles', filter: `id=eq.${battleId}`,
      } as any, (payload: any) => {
        const updated: Battle = payload.new;
        const prev = battleRef.current;
        battleRef.current = updated;
        setBattle(updated);

        // Game activated
        if (updated.status === 'active' && prev?.status !== 'active') {
          qStartRef.current = updated.current_question_started_at;
          runCountdown();
        }
        // Question advanced
        if (updated.status === 'active' &&
          updated.current_question_index !== prev?.current_question_index) {
          qStartRef.current = updated.current_question_started_at;
          setSelectedAnswer(null);
          setAnswerResult(null);
          advancingRef.current = false;
          if (phase === 'playing' || phase === 'countdown') startQuestionTimer(updated.time_per_question);
        }
        // Battle finished
        if (updated.status === 'finished') {
          clearTimer();
          setPhase('results');
        }
      })
      .on('postgres_changes', {
        event: 'UPDATE', schema: 'public', table: 'battle_players', filter: `battle_id=eq.${battleId}`,
      } as any, (payload: any) => {
        setPlayers(prev => prev.map(p => p.user_id === payload.new.user_id ? { ...p, ...payload.new } : p));
        if (payload.new.is_ready) checkBothReady();
      })
      .subscribe();
  }

  /* ── Wait for both ready → master starts ── */
  async function checkBothReady() {
    if (!isMasterRef.current || !battleId) return;
    const { data } = await (supabase as any).from('battle_players').select('is_ready').eq('battle_id', battleId);
    if (data?.every((p: any) => p.is_ready)) {
      await (supabase as any).from('battles').update({
        status: 'active',
        current_question_started_at: new Date().toISOString(),
        started_at: new Date().toISOString(),
      }).eq('id', battleId);
    }
  }

  /* ── Countdown 3-2-1 ── */
  function runCountdown() {
    setPhase('countdown');
    let c = 3; setCountdown(3);
    const iv = setInterval(() => {
      c--;
      if (c <= 0) {
        clearInterval(iv);
        setPhase('playing');
        startQuestionTimer(battleRef.current?.time_per_question ?? 15);
      } else { setCountdown(c); }
    }, 1000);
  }

  /* ── Per-question timer ── */
  function startQuestionTimer(sec: number) {
    clearTimer();
    setTimeLeft(sec);
    timerRef.current = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) { clearTimer(); onTimeUp(); return 0; }
        return prev - 1;
      });
    }, 1000);
  }
  function clearTimer() {
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
  }

  async function onTimeUp() {
    if (selectedAnswer === null) await submitAnswer('', 0, false);
    if (isMasterRef.current && !advancingRef.current) {
      advancingRef.current = true;
      setTimeout(() => advanceQuestion(), 1200);
    }
  }

  /* ── Answer selection ── */
  async function handleSelect(opt: string) {
    if (selectedAnswer !== null || phase !== 'playing' || !currentQ) return;
    clearTimer();

    const tpq = battleRef.current?.time_per_question ?? 15;
    const isCorrect = opt === currentQ.exam_questions.correct_answer;
    const base = BASE_PTS[battleRef.current?.difficulty ?? 'medium'] ?? 10;
    const speedBonus = isCorrect ? (timeLeft / tpq) * MAX_SPEED_BONUS : 0;
    const pts = isCorrect ? parseFloat((base + speedBonus).toFixed(1)) : 0;

    setSelectedAnswer(opt);
    setAnswerResult({ correct: isCorrect, points: pts });

    await submitAnswer(opt, pts, isCorrect);

    // Master advances after showing result
    if (isMasterRef.current && !advancingRef.current) {
      advancingRef.current = true;
      setTimeout(() => advanceQuestion(), 1800);
    }
  }

  async function submitAnswer(answer: string, pts: number, isCorrect: boolean) {
    if (!user || !battleId || !currentQ) return;
    const qIdx = battleRef.current?.current_question_index ?? 0;

    await (supabase as any).from('battle_answers').upsert({
      battle_id: battleId, user_id: user.id, question_index: qIdx,
      answer, is_correct: isCorrect, points_earned: pts,
      response_time_ms: ((battleRef.current?.time_per_question ?? 15) - timeLeft) * 1000,
    }, { onConflict: 'battle_id,user_id,question_index' });

    await (supabase as any).from('battle_players').update({
      score: parseFloat(((myPlayer?.score ?? 0) + pts).toFixed(1)),
      correct_count: (myPlayer?.correct_count ?? 0) + (isCorrect ? 1 : 0),
      wrong_count: (myPlayer?.wrong_count ?? 0) + (!isCorrect && answer ? 1 : 0),
    }).eq('battle_id', battleId).eq('user_id', user.id);
  }

  async function advanceQuestion() {
    if (!battleRef.current || !battleId) return;
    const nextIdx = battleRef.current.current_question_index + 1;
    if (nextIdx >= battleRef.current.question_count) {
      await endBattle();
    } else {
      await (supabase as any).from('battles').update({
        current_question_index: nextIdx,
        current_question_started_at: new Date().toISOString(),
      }).eq('id', battleId);
    }
  }

  async function endBattle() {
    if (!battleId || !user) return;
    const { data: finalP } = await (supabase as any).from('battle_players').select('*').eq('battle_id', battleId);
    const me = finalP?.find((p: any) => p.user_id === user.id);
    const opp = finalP?.find((p: any) => p.user_id !== user.id);

    if (me && opp) {
      // ELO calculation
      const { data: myEloRow } = await (supabase as any).from('user_elo').select('*').eq('user_id', user.id).single();
      const { data: oppEloRow } = await (supabase as any).from('user_elo').select('*').eq('user_id', opp.user_id).single();
      const myElo = myEloRow?.rating ?? 1000;
      const oppElo = oppEloRow?.rating ?? 1000;

      const actual = me.score > opp.score ? 1 : me.score === opp.score ? 0.5 : 0;
      const expected = 1 / (1 + Math.pow(10, (oppElo - myElo) / 400));
      const eloChange = Math.round(K_FACTOR * (actual - expected));
      const newRating = Math.max(100, myElo + eloChange);

      await Promise.all([
        (supabase as any).from('battle_players').update({
          final_rank: actual === 1 ? 1 : 2,
          elo_change: eloChange,
        }).eq('battle_id', battleId).eq('user_id', user.id),

        (supabase as any).from('user_elo').upsert({
          user_id: user.id, rating: newRating,
          wins: (myEloRow?.wins ?? 0) + (actual === 1 ? 1 : 0),
          losses: (myEloRow?.losses ?? 0) + (actual === 0 ? 1 : 0),
          draws: (myEloRow?.draws ?? 0) + (actual === 0.5 ? 1 : 0),
          updated_at: new Date().toISOString(),
        }, { onConflict: 'user_id' }),
      ]);
    }

    await (supabase as any).from('battles').update({ status: 'finished', finished_at: new Date().toISOString() }).eq('id', battleId);
  }

  /* ── RENDER PHASES ── */
  if (phase === 'loading' || phase === 'waiting') {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-4">
        <div className="w-10 h-10 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        <p className="text-muted-foreground font-medium">
          {phase === 'loading' ? 'Loading battle…' : 'Waiting for opponent to connect…'}
        </p>
      </div>
    );
  }

  if (phase === 'countdown') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background to-muted flex items-center justify-center">
        <div className="text-center">
          <AnimatePresence mode="wait">
            <motion.div key={countdown}
              initial={{ scale: 2.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.5, opacity: 0 }}
              transition={{ duration: 0.5 }}
              className="font-display text-[8rem] font-black text-primary leading-none">
              {countdown}
            </motion.div>
          </AnimatePresence>
          <p className="text-muted-foreground mt-4 font-medium">Get ready to battle!</p>
        </div>
      </div>
    );
  }

  if (phase === 'results') {
    const me = players.find(p => p.user_id === user?.id);
    const opp = players.find(p => p.user_id !== user?.id);
    const won = (me?.score ?? 0) > (opp?.score ?? 0);
    const draw = me?.score === opp?.score;
    const accuracy = me && (me.correct_count + me.wrong_count) > 0
      ? Math.round(me.correct_count / (me.correct_count + me.wrong_count) * 100) : 0;

    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }}
          className="bg-card rounded-3xl border border-border shadow-2xl p-8 max-w-md w-full text-center">
          {/* Result */}
          <div className="text-6xl mb-4">{draw ? '🤝' : won ? '🏆' : '💪'}</div>
          <h2 className={`font-display text-4xl font-black mb-1 ${draw ? 'text-amber-500' : won ? 'text-green-500' : 'text-red-500'}`}>
            {draw ? 'Draw!' : won ? 'Victory!' : 'Defeat!'}
          </h2>
          <p className="text-muted-foreground mb-6">
            {draw ? 'Perfectly matched!' : won ? 'Outstanding performance!' : 'Better luck next time!'}
          </p>

          {/* Scores */}
          <div className="flex items-center justify-center gap-6 bg-muted/50 rounded-2xl p-5 mb-6">
            <div>
              <div className="font-display text-3xl font-bold text-primary">{(me?.score ?? 0).toFixed(1)}</div>
              <div className="text-xs text-muted-foreground mt-1">Your Score</div>
            </div>
            <div className="text-xl font-bold text-muted-foreground">vs</div>
            <div>
              <div className="font-display text-3xl font-bold text-destructive">{(opp?.score ?? 0).toFixed(1)}</div>
              <div className="text-xs text-muted-foreground mt-1">Opponent</div>
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-3 gap-3 mb-6">
            {[
              { label: 'Correct', value: me?.correct_count ?? 0, color: 'text-green-500' },
              { label: 'Wrong',   value: me?.wrong_count   ?? 0, color: 'text-red-500' },
              { label: 'Accuracy', value: `${accuracy}%`,        color: 'text-primary' },
            ].map(s => (
              <div key={s.label} className="bg-muted/50 p-3 rounded-xl">
                <div className={`font-bold text-xl ${s.color}`}>{s.value}</div>
                <div className="text-xs text-muted-foreground">{s.label}</div>
              </div>
            ))}
          </div>

          {/* ELO change */}
          <div className={`flex items-center justify-center gap-2 p-3 rounded-xl mb-6 font-bold ${
            (me?.elo_change ?? 0) >= 0 ? 'bg-green-500/10 text-green-500' : 'bg-red-500/10 text-red-500'
          }`}>
            <Zap className="w-4 h-4" />
            ELO Change: {(me?.elo_change ?? 0) > 0 ? '+' : ''}{me?.elo_change ?? '…'}
          </div>

          <div className="flex gap-3">
            <Button variant="outline" className="flex-1" onClick={() => navigate('/battle')}>
              <Swords className="w-4 h-4 mr-2" /> Rematch
            </Button>
            <Button className="flex-1" onClick={() => navigate('/leaderboard')}>
              <Trophy className="w-4 h-4 mr-2" /> Leaderboard
            </Button>
          </div>
        </motion.div>
      </div>
    );
  }

  /* ── PLAYING ── */
  const opts = currentQ ? [
    { key: 'A', text: currentQ.exam_questions.option_a },
    { key: 'B', text: currentQ.exam_questions.option_b },
    { key: 'C', text: currentQ.exam_questions.option_c },
    { key: 'D', text: currentQ.exam_questions.option_d },
  ] : [];
  const correct = currentQ?.exam_questions.correct_answer;
  const tpq = battle?.time_per_question ?? 15;
  const timerPct = (timeLeft / tpq) * 100;
  const qIdx = battle?.current_question_index ?? 0;
  const qTotal = battle?.question_count ?? 10;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header scoreboard */}
      <div className="bg-card border-b border-border px-4 py-3 flex-shrink-0">
        <div className="max-w-2xl mx-auto flex items-center gap-4">
          {/* My score */}
          <div className="flex-1">
            <div className="text-xs text-muted-foreground truncate">{profile?.full_name || 'You'}</div>
            <div className="font-display text-2xl font-bold text-primary tabular-nums">{(myPlayer?.score ?? 0).toFixed(1)}</div>
          </div>

          {/* Progress pips */}
          <div className="flex-shrink-0 text-center">
            <div className="text-xs text-muted-foreground mb-1.5">Q {qIdx + 1} / {qTotal}</div>
            <div className="flex gap-1">
              {Array.from({ length: qTotal }).map((_, i) => (
                <div key={i} className={`w-2 h-2 rounded-full transition-colors ${
                  i < qIdx ? 'bg-primary' : i === qIdx ? 'bg-amber-400 animate-pulse' : 'bg-muted'
                }`} />
              ))}
            </div>
          </div>

          {/* Opponent score */}
          <div className="flex-1 text-right">
            <div className="text-xs text-muted-foreground truncate">Opponent</div>
            <div className="font-display text-2xl font-bold text-destructive tabular-nums">{(opponent?.score ?? 0).toFixed(1)}</div>
          </div>
        </div>
      </div>

      {/* Timer bar */}
      <div className="h-2 bg-muted flex-shrink-0">
        <motion.div
          className={`h-full transition-colors duration-300 ${timerPct > 66 ? 'bg-green-500' : timerPct > 33 ? 'bg-amber-500' : 'bg-destructive'}`}
          style={{ width: `${timerPct}%` }} transition={{ duration: 0.8 }} />
      </div>

      {/* Game area */}
      <div className="flex-1 flex flex-col items-center justify-center p-4 overflow-auto">
        <div className="w-full max-w-2xl">
          {/* Timer pill */}
          <div className="flex justify-center mb-6">
            <div className={`flex items-center gap-2 px-5 py-2.5 rounded-full font-bold transition-colors ${
              timeLeft <= 5 ? 'bg-destructive/10 text-destructive' : 'bg-muted'
            }`}>
              <Clock className="w-4 h-4" />
              <span className="font-display text-xl tabular-nums">{timeLeft}s</span>
            </div>
          </div>

          {/* Question */}
          <AnimatePresence mode="wait">
            {currentQ && (
              <motion.div key={qIdx} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }}>
                <div className="bg-card rounded-2xl border border-border p-6 mb-5 shadow-sm">
                  <p className="text-lg font-semibold leading-relaxed">{currentQ.exam_questions.question}</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {opts.map(opt => {
                    const isSelected = selectedAnswer === opt.key;
                    const isCorrectOpt = correct === opt.key;
                    const revealed = answerResult !== null;

                    let cls = 'bg-card border-border hover:border-primary/50';
                    if (revealed) {
                      if (isCorrectOpt)      cls = 'bg-green-500/10 border-green-500';
                      else if (isSelected)   cls = 'bg-destructive/10 border-destructive';
                    } else if (isSelected)    cls = 'bg-primary/10 border-primary';

                    return (
                      <motion.button key={opt.key}
                        whileHover={!selectedAnswer ? { scale: 1.015 } : {}}
                        whileTap={!selectedAnswer ? { scale: 0.985 } : {}}
                        onClick={() => handleSelect(opt.key)}
                        disabled={!!selectedAnswer}
                        className={`text-left p-4 rounded-xl border-2 transition-all flex items-center gap-3 ${cls} ${selectedAnswer ? 'cursor-default' : 'cursor-pointer'}`}>
                        <span className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center text-sm font-bold flex-shrink-0">
                          {opt.key}
                        </span>
                        <span className="text-sm font-medium leading-tight">{opt.text}</span>
                        {revealed && isCorrectOpt && <Check className="w-4 h-4 text-green-500 ml-auto flex-shrink-0" />}
                        {revealed && isSelected && !isCorrectOpt && <X className="w-4 h-4 text-destructive ml-auto flex-shrink-0" />}
                      </motion.button>
                    );
                  })}
                </div>

                {/* Points feedback */}
                <AnimatePresence>
                  {answerResult && (
                    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                      className={`mt-4 p-3 rounded-xl text-center font-bold ${answerResult.correct ? 'bg-green-500/10 text-green-500' : 'bg-muted text-muted-foreground'}`}>
                      {answerResult.correct
                        ? <>✅ +{answerResult.points.toFixed(1)} pts <span className="font-normal text-sm opacity-70">(speed bonus included)</span></>
                        : selectedAnswer ? `❌ No points — correct: ${correct}` : '⏱️ Time\'s up!'}
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
