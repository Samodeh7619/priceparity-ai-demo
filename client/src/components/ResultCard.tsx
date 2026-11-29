import { AnimatePresence, motion } from 'framer-motion';
import { BarChart3, Lock, Sparkles } from 'lucide-react';
import type { PricingResult } from '../types';

interface ResultCardProps {
  result: PricingResult | null;
  country: string;
  isPro: boolean;
  onUnlock: () => void;
  onGetWidget: () => void;
}

// The dashboard's right column: an empty prompt until a strategy is generated, then the local
// price and the AI pitch, which stays blurred behind an Unlock button for non-Pro users.
export const ResultCard = ({ result, country, isPro, onUnlock, onGetWidget }: ResultCardProps) => (
  <AnimatePresence mode="wait">
    {!result ? (
      <div className="h-full flex flex-col items-center justify-center border-2 border-dashed border-slate-200 rounded-[3rem] p-12 text-center text-slate-300 min-h-112.5"><BarChart3 size={48} className="opacity-10 mb-4"/><p className="font-bold">Enter details to see localized strategy.</p></div>
    ) : (
      <motion.div initial={{ scale: 0.95 }} animate={{ scale: 1 }} className="bg-slate-900 text-white p-10 rounded-[3rem] shadow-2xl relative overflow-hidden">
        <div className="flex items-center gap-2 text-blue-400 mb-8 font-black text-xs tracking-widest uppercase"><Sparkles size={16} /> Logic Applied</div>
        <h3 className="text-6xl font-black mb-4 leading-none tracking-tighter text-white">{result.localPriceFormatted || `$${result.suggestedPrice}`}</h3>
        <p className="text-slate-400 uppercase font-black mb-10 text-sm tracking-widest underline decoration-blue-600 decoration-4 underline-offset-8">Fair Price for {result.countryName || country}</p>
        <div className="bg-white/5 p-6 rounded-4xl border border-white/10 relative">
          <p className="text-blue-400 text-[10px] font-black uppercase mb-3 tracking-widest flex items-center gap-2"><Sparkles size={12}/> AI Marketing Pitch</p>
          <div className={!isPro ? "blur-2xl select-none opacity-20 pointer-events-none" : ""}><p className="italic text-xl text-slate-100 font-serif leading-relaxed whitespace-pre-line"> "{result.localizedPitch}"</p></div>
          {!isPro && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900/60 rounded-4xl p-6 text-center">
              <Lock className="text-blue-500 mb-3" size={20}/><button onClick={onUnlock} className="bg-white text-slate-900 px-6 py-2.5 rounded-full text-[10px] font-black uppercase shadow-2xl">Unlock Pro Features</button>
            </div>
          )}
        </div>
        <button onClick={onGetWidget} className="w-full bg-white text-slate-900 py-5 rounded-3xl font-black text-xs uppercase tracking-widest shadow-lg hover:bg-slate-100 active:scale-95 transition-all mt-4">Get Code Widget</button>
      </motion.div>
    )}
  </AnimatePresence>
);
