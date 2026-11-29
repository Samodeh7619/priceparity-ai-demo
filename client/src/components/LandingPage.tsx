import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, LifeBuoy, Mail, ShieldCheck, Sparkles, Zap } from 'lucide-react';

interface LandingPageProps {
  onSignIn: () => void;
  onOpenHelp: () => void;
  onEmailClick: (e: React.MouseEvent<HTMLAnchorElement>) => void;
  // Shared pieces the page shows on top (toasts, chat, sign-in and help modals).
  children?: ReactNode;
}

// The signed-out home page. The price widget fills in the data-pp-price marker with the
// visitor's local price.
export const LandingPage = ({ onSignIn, onOpenHelp, onEmailClick, children }: LandingPageProps) => (
  <div className="min-h-screen bg-white text-slate-900 font-sans selection:bg-blue-100 overflow-x-hidden flex flex-col">
    {children}
    
    <div className="fixed inset-0 -z-10 pointer-events-none overflow-hidden">
      <div className="absolute top-[-5%] left-[-10%] w-[50%] h-[40%] bg-blue-50/50 rounded-full blur-[120px] animate-pulse"></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-purple-50/40 rounded-full blur-[100px]"></div>
    </div>

    <nav className="py-4 px-6 max-w-7xl mx-auto w-full flex justify-between items-center sticky top-0 z-40 bg-white/60 backdrop-blur-md">
      <div className="flex items-center gap-2 font-black text-2xl tracking-tighter uppercase italic text-slate-900">
        <img src="/logo.png" alt="PriceParity Logo" className="w-10 h-10 object-contain drop-shadow-sm" />
          PRICE<span className="text-blue-600">PARITY</span>
      </div>
      <button onClick={onSignIn} className="bg-slate-900 text-white px-6 py-2 rounded-full text-sm font-bold shadow-xl active:scale-95 transition-all">Sign In</button>
    </nav>

    {/* --- HERO SECTION --- */}
  <section className="max-w-6xl mx-auto px-6 pt-2 pb-12 text-center relative z-10">
    <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
      
      {/* FLEX CONTAINER: Moves both badges to one line */}
      <div className="mb-6 flex justify-center items-center min-h-11 w-full overflow-visible">
        
        {/* 1. LOCAL OFFER BADGE (Self-filling Widget) */}
        
          {/* The widget script will inject the offer text here */}
        
        <div data-pp-price="12"></div>

        {/* 2. THE FUTURE BADGE */}
        <div className="inline-flex items-center gap-2 bg-blue-50/50 text-blue-600 px-4 py-2 rounded-full text-[10px] font-black tracking-widest uppercase border border-blue-100">
          <Sparkles size={12} fill="currentColor" /> The Future of Global Sales
        </div>
      </div>

      {/* HERO TITLE (Everything else is now pushed up because pt-10 is now pt-2) */}
      <h1 className="text-6xl md:text-8xl font-black text-slate-900 mb-6 leading-[0.9] tracking-tight">
        One price does not <br /> <span className="text-blue-600">fit the world.</span>
      </h1>
        <p className="text-slate-500 text-xl md:text-2xl mb-12 max-w-2xl mx-auto leading-relaxed">AI optimization for local economies in 20+ countries.</p>
        <button onClick={onSignIn} className="group bg-blue-600 text-white px-10 py-6 rounded-4xl font-black text-xl hover:bg-blue-700 shadow-2xl transition-all active:scale-95 flex items-center gap-3 mx-auto">Get Started Free <ArrowRight /></button>
        <p className="mt-10 text-slate-400 text-xs font-bold uppercase tracking-[0.2em]">Trusted by Digital Creators Worldwide</p>
      </motion.div>
    </section>

    <section className="max-w-6xl mx-auto px-6 py-12 grid md:grid-cols-3 gap-12 md:gap-20 border-t border-slate-100">
        <div className="space-y-4 flex flex-col items-center text-center md:items-start md:text-left">
          <div className="w-14 h-14 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center border border-blue-100 shadow-sm"><Zap size={24} /></div>
          <h4 className="text-2xl font-black tracking-tight">1. PPP Intelligence</h4>
          <p className="text-slate-500 text-sm font-medium">Calculate fair prices based on local purchasing power automatically.</p>
        </div>
        <div className="space-y-4 flex flex-col items-center text-center">
          <div className="w-14 h-14 bg-purple-50 text-purple-600 rounded-2xl flex items-center justify-center border border-purple-100 shadow-sm"><Sparkles size={24} /></div>
          <h4 className="text-2xl font-black tracking-tight">2. Cultural AI</h4>
          <p className="text-slate-500 text-sm font-medium">AI rewrites your pitch to match cultural success triggers.</p>
        </div>
        <div className="space-y-4 flex flex-col items-center text-center md:items-end md:text-right">
          <div className="w-14 h-14 bg-green-50 text-green-600 rounded-2xl flex items-center justify-center border border-green-100 shadow-sm"><ShieldCheck size={24} /></div>
          <h4 className="text-2xl font-black tracking-tight">3. Global Checkout</h4>
          <p className="text-slate-500 text-sm font-medium">Monetize instantly using our secure, 1-line script for any website.</p>
        </div>
    </section>

    <section className="max-w-6xl mx-auto px-6 pt-10 pb-16 text-center">
      <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
        <div id="price-parity-display" className="mb-6 min-h-10 flex justify-center items-center"></div>
        <button onClick={onSignIn} className="group bg-blue-600 text-white px-10 py-6 rounded-4xl font-black text-xl hover:bg-blue-700 shadow-2xl transition-all active:scale-95 flex items-center gap-3 mx-auto">Get Started Free <ArrowRight /></button>
      </motion.div>
    </section>

    <footer className="py-12 mt-auto text-center border-t border-slate-100 bg-white">
      <div className="flex justify-center gap-8 mb-6">
        <button onClick={onOpenHelp} className="flex items-center gap-2 text-sm font-bold text-slate-400 hover:text-blue-600 transition-all uppercase tracking-widest"><LifeBuoy size={16} /> Help Center</button>
        <a href="mailto:support@example.com" onClick={onEmailClick} className="flex items-center gap-2 text-sm font-bold text-slate-400 hover:text-blue-600 transition-all uppercase tracking-widest"><Mail size={16} /> Contact</a>
        <a href="/privacy.html" className="flex items-center gap-2 text-sm font-bold text-slate-400 hover:text-blue-600 transition-all uppercase tracking-widest"><ShieldCheck size={16} /> Privacy</a>
      </div>
      <p className="text-slate-300 text-[10px] font-black uppercase tracking-[0.4em]">© 2026 PriceParity AI Demo</p>
    </footer>
  </div>
);
