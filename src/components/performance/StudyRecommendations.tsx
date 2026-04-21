 import { motion } from "framer-motion";
 import {
   Lightbulb,
   Target,
   BookOpen,
   AlertTriangle,
   ArrowRight,
   Clock,
   TrendingUp,
   Flame,
   Star,
 } from "lucide-react";
 import { Button } from "@/components/ui/button";
 import { Link } from "react-router-dom";
 
 interface ChapterPerformance {
   chapter_id: string;
   chapter_name: string;
   total_questions: number;
   correct_answers: number;
   percentage: number;
 }
 
 interface YearPerformance {
   year: number;
   yearLabel: string;
   completed_exams: number;
   average_score: number;
   total_questions: number;
   correct_answers: number;
 }
 
 interface StudyRecommendationsProps {
   chapterPerformance: ChapterPerformance[];
   yearPerformance: YearPerformance[];
   averageScore: number;
   streakDays: number;
   totalTimeSpent: number;
 }
 
 interface Recommendation {
   id: string;
   type: "critical" | "improvement" | "maintain" | "goal";
   icon: React.ElementType;
   title: string;
   description: string;
   action?: string;
   actionHref?: string;
   priority: number;
 }
 
 export const StudyRecommendations = ({
   chapterPerformance,
   yearPerformance,
   averageScore,
   streakDays,
   totalTimeSpent,
 }: StudyRecommendationsProps) => {
   const generateRecommendations = (): Recommendation[] => {
     const recommendations: Recommendation[] = [];
 
     // Sort chapters by performance
     const weakChapters = chapterPerformance
       .filter((c) => c.percentage < 60)
       .sort((a, b) => a.percentage - b.percentage);
 
     const moderateChapters = chapterPerformance
       .filter((c) => c.percentage >= 60 && c.percentage < 75)
       .sort((a, b) => a.percentage - b.percentage);
 
     const strongChapters = chapterPerformance
       .filter((c) => c.percentage >= 75)
       .sort((a, b) => b.percentage - a.percentage);
 
     // Critical: Chapters needing immediate attention (below 60%)
     if (weakChapters.length > 0) {
       const topWeak = weakChapters.slice(0, 3);
       recommendations.push({
         id: "critical-chapters",
         type: "critical",
         icon: AlertTriangle,
         title: "Focus on Weak Areas",
         description: `You're scoring below 60% in ${topWeak.map((c) => c.chapter_name).join(", ")}. These chapters need immediate attention to improve your overall performance.`,
         action: "Practice These Chapters",
         actionHref: "/exams",
         priority: 1,
       });
     }
 
     // Improvement: Moderate chapters that need some work (60-75%)
     if (moderateChapters.length > 0) {
       const topModerate = moderateChapters.slice(0, 2);
       recommendations.push({
         id: "moderate-chapters",
         type: "improvement",
         icon: TrendingUp,
         title: "Almost There!",
         description: `${topModerate.map((c) => c.chapter_name).join(" and ")} ${topModerate.length > 1 ? "are" : "is"} close to mastery. A few more practice sessions could push your score above 75%.`,
         action: "Keep Practicing",
         actionHref: "/exams",
         priority: 2,
       });
     }
 
     // Maintain: Celebrate strong chapters
     if (strongChapters.length > 0) {
       const topStrong = strongChapters.slice(0, 2);
       recommendations.push({
         id: "strong-chapters",
         type: "maintain",
         icon: Star,
         title: "Keep It Up!",
         description: `Excellent work on ${topStrong.map((c) => c.chapter_name).join(" and ")}! Your scores are above 75%. Keep reviewing to maintain your edge.`,
         priority: 4,
       });
     }
 
     // Year-based recommendations
     const weakYears = yearPerformance
       .filter((y) => y.average_score < 60 && y.completed_exams > 0)
       .sort((a, b) => a.average_score - b.average_score);
 
     if (weakYears.length > 0) {
       recommendations.push({
         id: "weak-years",
         type: "improvement",
         icon: BookOpen,
         title: "Year-Specific Practice",
         description: `Your performance in ${weakYears.map((y) => y.yearLabel).join(" and ")} exams is below 60%. Consider focusing on exam patterns from ${weakYears.length === 1 ? "this year" : "these years"}.`,
         action: "View Exams by Year",
         actionHref: "/exams",
         priority: 3,
       });
     }
 
     // Streak-based recommendation
     if (streakDays === 0) {
       recommendations.push({
         id: "start-streak",
         type: "goal",
         icon: Flame,
         title: "Start Your Study Streak",
         description:
           "Begin a daily study habit! Even 15 minutes of practice each day can significantly improve retention and exam performance.",
         action: "Start Today",
         actionHref: "/exams",
         priority: 5,
       });
     } else if (streakDays >= 7) {
       recommendations.push({
         id: "maintain-streak",
         type: "maintain",
         icon: Flame,
         title: `${streakDays}-Day Streak! 🔥`,
         description:
           "Amazing consistency! Keep your streak alive. Research shows that spaced repetition dramatically improves long-term memory.",
         priority: 6,
       });
     }
 
     // Time-based recommendation
     const hoursSpent = Math.floor(totalTimeSpent / 3600);
     if (hoursSpent < 5 && averageScore < 70) {
       recommendations.push({
         id: "more-time",
         type: "goal",
         icon: Clock,
         title: "Increase Study Time",
         description:
           "You've spent less than 5 hours practicing. Aim for at least 1-2 hours of focused study per week to see significant improvement.",
         action: "Practice Now",
         actionHref: "/exams",
         priority: 4,
       });
     }
 
     // Goal-based recommendation
     if (averageScore < 70) {
       recommendations.push({
         id: "target-70",
         type: "goal",
         icon: Target,
         title: "Target: 70% Average",
         description: `Your current average is ${averageScore}%. Set a goal to reach 70% by focusing on your weakest chapters first and practicing consistently.`,
         priority: 3,
       });
     } else if (averageScore < 85) {
       recommendations.push({
         id: "target-85",
         type: "goal",
         icon: Target,
         title: "Aim for Excellence",
         description: `Great progress at ${averageScore}%! Push for 85%+ by reviewing mistakes and tackling harder questions in your moderate-performing chapters.`,
         priority: 4,
       });
     }
 
     // Sort by priority and return top recommendations
     return recommendations.sort((a, b) => a.priority - b.priority).slice(0, 4);
   };
 
   const recommendations = generateRecommendations();
 
   const getTypeStyles = (type: Recommendation["type"]) => {
     switch (type) {
       case "critical":
         return "bg-destructive/10 border-destructive/20 text-destructive";
       case "improvement":
         return "bg-warning/10 border-warning/20 text-warning";
       case "maintain":
         return "bg-success/10 border-success/20 text-success";
       case "goal":
         return "bg-primary/10 border-primary/20 text-primary";
       default:
         return "bg-muted border-border text-foreground";
     }
   };
 
   const getIconStyles = (type: Recommendation["type"]) => {
     switch (type) {
       case "critical":
         return "bg-destructive/20 text-destructive";
       case "improvement":
         return "bg-warning/20 text-warning";
       case "maintain":
         return "bg-success/20 text-success";
       case "goal":
         return "bg-primary/20 text-primary";
       default:
         return "bg-muted text-foreground";
     }
   };
 
   if (recommendations.length === 0) {
     return null;
   }
 
   return (
     <motion.div
       initial={{ opacity: 0, y: 20 }}
       animate={{ opacity: 1, y: 0 }}
       className="bg-card rounded-2xl p-6 border border-border"
     >
       <div className="flex items-center gap-3 mb-6">
         <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
           <Lightbulb className="w-5 h-5 text-primary" />
         </div>
         <div>
           <h2 className="font-display text-xl font-semibold">
             Study Recommendations
           </h2>
           <p className="text-sm text-muted-foreground">
             Personalized tips based on your performance
           </p>
         </div>
       </div>
 
       <div className="grid gap-4 md:grid-cols-2">
         {recommendations.map((rec, index) => (
           <motion.div
             key={rec.id}
             initial={{ opacity: 0, y: 10 }}
             animate={{ opacity: 1, y: 0 }}
             transition={{ delay: index * 0.1 }}
             className={`p-4 rounded-xl border ${getTypeStyles(rec.type)}`}
           >
             <div className="flex items-start gap-3">
               <div
                 className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${getIconStyles(rec.type)}`}
               >
                 <rec.icon className="w-5 h-5" />
               </div>
               <div className="flex-1 min-w-0">
                 <h3 className="font-semibold text-foreground mb-1">
                   {rec.title}
                 </h3>
                 <p className="text-sm text-muted-foreground mb-3">
                   {rec.description}
                 </p>
                 {rec.action && rec.actionHref && (
                   <Link to={rec.actionHref}>
                     <Button variant="ghost" size="sm" className="h-8 px-3 -ml-3">
                       {rec.action}
                       <ArrowRight className="w-4 h-4 ml-1" />
                     </Button>
                   </Link>
                 )}
               </div>
             </div>
           </motion.div>
         ))}
       </div>
     </motion.div>
   );
 };