import { motion } from "framer-motion";
import { Star, Quote } from "lucide-react";

const TestimonialsSection = () => {
  const testimonials = [
    {
      name: "Abebe Kebede",
      role: "4th Year, Natural Science",
      image: "https://api.dicebear.com/7.x/avataaars/svg?seed=abebe",
      content: "MockPrep helped me score in the top 5% of my exit exam. The practice questions were incredibly similar to the actual exam!",
      rating: 5,
    },
    {
      name: "Sara Mohammed",
      role: "3rd Year, Social Science",
      image: "https://api.dicebear.com/7.x/avataaars/svg?seed=sara",
      content: "The detailed analytics showed me exactly where I needed to improve. I went from struggling to excelling in just one semester.",
      rating: 5,
    },
    {
      name: "Daniel Tesfaye",
      role: "2nd Year, Natural Science",
      image: "https://api.dicebear.com/7.x/avataaars/svg?seed=daniel",
      content: "I love how exams are organized by year and department. It's so easy to find relevant practice material.",
      rating: 5,
    },
    {
      name: "Hanna Girma",
      role: "4th Year, Social Science",
      image: "https://api.dicebear.com/7.x/avataaars/svg?seed=hanna",
      content: "The timed practice exams really helped me manage my time better during the actual exams. Highly recommended!",
      rating: 5,
    },
  ];

  return (
    <section id="testimonials" className="py-20 md:py-32 relative overflow-hidden">
      <div className="absolute inset-0 -z-10">
        <div className="absolute bottom-0 right-0 w-96 h-96 bg-accent/10 rounded-full blur-3xl" />
      </div>

      <div className="container mx-auto px-4">
        {/* Header */}
        <div className="text-center max-w-3xl mx-auto mb-16">
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="font-display text-3xl md:text-5xl font-bold mb-6"
          >
            Loved by <span className="text-accent">Students</span>
          </motion.h2>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 }}
            className="text-lg text-muted-foreground"
          >
            Join thousands of students who have improved their grades with MockPrep
          </motion.p>
        </div>

        {/* Testimonials Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-5xl mx-auto">
          {testimonials.map((testimonial, index) => (
            <motion.div
              key={testimonial.name}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: index * 0.1 }}
              className="bg-card rounded-2xl p-8 border border-border relative hover-lift"
            >
              {/* Quote Icon */}
              <div className="absolute top-6 right-6 w-10 h-10 rounded-full bg-accent/10 flex items-center justify-center">
                <Quote className="w-5 h-5 text-accent" />
              </div>

              {/* Stars */}
              <div className="flex gap-1 mb-4">
                {Array.from({ length: testimonial.rating }).map((_, i) => (
                  <Star key={i} className="w-5 h-5 text-warning fill-warning" />
                ))}
              </div>

              {/* Content */}
              <p className="text-foreground mb-6 leading-relaxed">
                "{testimonial.content}"
              </p>

              {/* Author */}
              <div className="flex items-center gap-4">
                <img
                  src={testimonial.image}
                  alt={testimonial.name}
                  className="w-12 h-12 rounded-full bg-muted"
                />
                <div>
                  <div className="font-semibold">{testimonial.name}</div>
                  <div className="text-sm text-muted-foreground">{testimonial.role}</div>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default TestimonialsSection;
