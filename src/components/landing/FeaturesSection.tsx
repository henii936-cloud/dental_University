import { motion } from "framer-motion";
import { 
  BookOpen, 
  Brain, 
  Clock, 
  Shield, 
  BarChart3, 
  Users,
  Sparkles,
  Target
} from "lucide-react";

const FeaturesSection = () => {
  const features = [
    {
      icon: BookOpen,
      title: "Stream-Based Exams",
      description: "Access exams tailored to Natural Science or Social Science streams with department-specific questions.",
      color: "from-blue-500 to-cyan-500",
    },
    {
      icon: Brain,
      title: "Smart Question Bank",
      description: "Over 10,000 questions with randomization to ensure unique exam experiences every time.",
      color: "from-purple-500 to-pink-500",
    },
    {
      icon: Clock,
      title: "Timed Practice",
      description: "Realistic exam conditions with countdown timers and auto-submission features.",
      color: "from-orange-500 to-red-500",
    },
    {
      icon: BarChart3,
      title: "Performance Analytics",
      description: "Detailed insights into your strengths and weaknesses with progress tracking over time.",
      color: "from-green-500 to-emerald-500",
    },
    {
      icon: Shield,
      title: "Secure Testing",
      description: "Anti-cheating measures ensure fair assessments and reliable results.",
      color: "from-indigo-500 to-purple-500",
    },
    {
      icon: Target,
      title: "Year-Based Curriculum",
      description: "Organized exams from 1st to 4th year including comprehensive exit exams.",
      color: "from-teal-500 to-cyan-500",
    },
  ];

  return (
    <section id="features" className="py-20 md:py-32 relative">
      <div className="absolute inset-0 -z-10">
        <div className="absolute top-1/2 left-0 w-96 h-96 bg-primary/5 rounded-full blur-3xl" />
      </div>

      <div className="container mx-auto px-4">
        {/* Header */}
        <div className="text-center max-w-3xl mx-auto mb-16">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 text-primary mb-6"
          >
            <Sparkles className="w-4 h-4" />
            <span className="text-sm font-medium">Powerful Features</span>
          </motion.div>
          
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 }}
            className="font-display text-3xl md:text-5xl font-bold mb-6"
          >
            Everything You Need to{" "}
            <span className="text-accent">Excel</span>
          </motion.h2>
          
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.2 }}
            className="text-lg text-muted-foreground"
          >
            Our comprehensive platform provides all the tools and resources 
            needed to prepare effectively for your university exams.
          </motion.p>
        </div>

        {/* Features Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map((feature, index) => (
            <motion.div
              key={feature.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: index * 0.1 }}
              className="group relative bg-card rounded-2xl p-8 border border-border hover:border-accent/50 transition-all duration-300 hover-lift"
            >
              {/* Icon */}
              <div className={`w-14 h-14 rounded-xl bg-gradient-to-br ${feature.color} flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-300`}>
                <feature.icon className="w-7 h-7 text-white" />
              </div>

              {/* Content */}
              <h3 className="font-display text-xl font-semibold mb-3 group-hover:text-accent transition-colors">
                {feature.title}
              </h3>
              <p className="text-muted-foreground leading-relaxed">
                {feature.description}
              </p>

              {/* Hover Effect */}
              <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-accent/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default FeaturesSection;
