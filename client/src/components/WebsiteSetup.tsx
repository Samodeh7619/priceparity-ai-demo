import toast from 'react-hot-toast';
import { motion } from 'framer-motion';
import { Download, ShieldCheck } from 'lucide-react';
import { API_BASE } from '../config';
import { downloadSubscriberGuide } from '../subscriberGuide';

// Pro users' setup steps for their own website: the price marker, the widget script, matching
// checkout discounts, plus the WordPress plugin and the subscriber guide PDF.
export const WebsiteSetup = () => (
  <motion.section initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-20 max-w-4xl mx-auto pb-20">
    <div className="bg-white rounded-[3rem] p-10 border border-slate-100 shadow-2xl shadow-slate-200/50">
      <div className="flex items-center gap-4 mb-8">
        <div className="w-12 h-12 bg-blue-600 text-white rounded-2xl flex items-center justify-center shadow-lg shadow-blue-200">
          <ShieldCheck size={24} />
        </div>
        <div>
          <h3 className="text-2xl font-black text-slate-800">Website Pricing Setup</h3>
          <p className="text-slate-400 text-sm">Set up once, then localize every marked product price.</p>
        </div>
      </div>

      <div className="grid md:grid-cols-3 gap-8">
        {/* Step 1 */}
        <div className="space-y-3">
          <span className="text-blue-600 font-black text-sm">STEP 01</span>
          <h5 className="font-bold text-slate-700 leading-tight">Mark Your Prices</h5>
          <p className="text-xs text-slate-400 leading-relaxed">Add the marker to your shared product-price template so every product using it can update automatically.</p>
          <div className="bg-slate-900 p-3 rounded-lg font-mono text-[9px] text-blue-300">
            {`<span data-pp-price="100"></span>`}
          </div>
        </div>

        {/* Step 2 */}
        <div className="space-y-3">
          <span className="text-blue-600 font-black text-sm">STEP 02</span>
          <h5 className="font-bold text-slate-700 leading-tight">Install Once</h5>
          <p className="text-xs text-slate-400 leading-relaxed">Add the script in your site's global custom-code area. Do not add it to every product page.</p>
          <div className="bg-slate-900 p-3 rounded-lg font-mono text-[9px] text-blue-300 break-all">
            {`<script src="${API_BASE}/widget"></script>`}
          </div>
        </div>

        {/* Step 3 */}
        <div className="space-y-3">
          <span className="text-blue-600 font-black text-sm">STEP 03</span>
          <h5 className="font-bold text-slate-700 leading-tight">Match Checkout</h5>
          <p className="text-xs text-slate-400 leading-relaxed">Create your 20%, 50%, and 70% gateway discounts, then test each tier against the displayed price.</p>
          <div className="bg-slate-900 p-3 rounded-lg font-mono text-[9px] text-blue-300">
            {`HIGH = 30% of base price\nMID = 50%\nLOW = 80%`}
          </div>
        </div>
      </div>

      <button 
        onClick={() => {
          navigator.clipboard.writeText(`<script src="${API_BASE}/widget"></script>`);
          toast.success("Script copied to clipboard!");
        }}
        className="mt-10 w-full py-4 bg-slate-900 text-white rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-blue-600 transition-all active:scale-95 shadow-xl"
      >
        Copy Demo Widget Script
      </button>
      <a
        href="https://example.com/priceparity-ai.zip"
        download
        className="mt-3 block w-full py-4 text-center border-2 border-blue-600 text-blue-600 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-blue-600 hover:text-white transition-all active:scale-95"
      >
        Download WordPress Plugin
      </a>
      <button
        onClick={downloadSubscriberGuide}
        className="mt-3 w-full py-4 border-2 border-slate-200 text-slate-700 rounded-2xl font-black text-xs uppercase tracking-widest hover:border-blue-600 hover:text-blue-600 transition-all active:scale-95"
      >
        <Download size={16} className="inline-block mr-2" />
        Download Subscriber Guide PDF
      </button>
    </div>
  </motion.section>
);
