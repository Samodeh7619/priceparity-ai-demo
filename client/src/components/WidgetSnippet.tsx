import toast from 'react-hot-toast';
import { API_BASE } from '../config';

// The code a Pro user pastes into their site for the product they just priced: the price marker
// with that product's price, and the widget script. "Get Code Widget" scrolls here.
export const WidgetSnippet = ({ price }: { price: string }) => (
  <div id="widget-section" className="mb-24 p-8 md:p-12 bg-white rounded-[3rem] border-2 border-dashed border-slate-100 shadow-2xl animate-in zoom-in">
    <h4 className="text-2xl font-black text-slate-800 mb-2 uppercase italic underline decoration-blue-600 underline-offset-8">Global Revenue Widget</h4>
    <p className="text-slate-500 mb-8 max-w-lg font-medium text-sm">Paste this into your site to automate local pricing based on IP.</p>
    <div className="bg-slate-900 p-6 rounded-3xl font-mono text-[10px] text-blue-300 overflow-x-auto shadow-inner leading-relaxed text-left">
        {`<!-- Add the attribute to price elements -->\n<span data-pp-price="${price}"></span>\n\n<!-- Add script once at the bottom -->\n<script src="${API_BASE}/widget"></script>`}
    </div>
    <button onClick={() => { navigator.clipboard.writeText(`<span data-pp-price="${price}"></span>\n<script src="${API_BASE}/widget"></script>`); toast.success("Code copied!"); }}
        className="mt-6 text-xs font-black text-blue-600 uppercase tracking-widest hover:underline transition-all">Copy Logic Code</button>
  </div>
);
