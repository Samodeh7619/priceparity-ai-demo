import type { Strategy } from '../types';

// The user's six most recent strategies (the server returns them newest first).
export const StrategyHistory = ({ strategies }: { strategies: Strategy[] }) => {
  if (strategies.length === 0) return null;
  return (
    <div className="pt-20 border-t border-slate-100">
       <h3 className="text-2xl font-black text-slate-800 mb-10 tracking-tight">Recent Optimizations</h3>
       <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
        {strategies.slice(0, 6).map((h) => (
          <div key={h._id} className="bg-white p-7 rounded-4xl border border-white shadow-xl shadow-slate-100 text-left">
            <div className="flex justify-between mb-4"><h4 className="font-bold text-slate-800 line-clamp-1">{h.productName}</h4><span className="text-blue-600 font-black tracking-tighter text-sm">${h.suggestedPrice}</span></div>
            <p className="text-[10px] font-black uppercase text-slate-400 mb-2 tracking-wider">{h.country}</p>
            <p className="text-xs text-slate-400 italic line-clamp-2 leading-relaxed">"{h.pitch}"</p>
          </div>
        ))}
      </div>
    </div>
  );
};
