"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import Image from "next/image";
import type { Tone } from "@/lib/types";
import { runCampaign } from "@/lib/api";
import { saveToHistory } from "@/lib/history";

const TONES: { value: Tone; label: string; sub: string }[] = [
  { value: "professional", label: "Professional", sub: "Authoritative" },
  { value: "casual", label: "Casual", sub: "Conversational" },
  { value: "bold", label: "Bold", sub: "High-energy" },
  { value: "empathetic", label: "Empathetic", sub: "Human-centered" },
];

const SAMPLE_TEXT = `CampaignPilot AI is a multi-agent content generation platform built for marketing teams. It takes a source document and autonomously produces a coordinated multi-channel campaign through a three-stage AI pipeline.

The system uses three specialized agents:
1. A Research & Fact-Check Agent that extracts verified facts from source material
2. A Creative Copywriter Agent that generates a blog post, social media thread, and email teaser
3. An Editor-in-Chief Agent that reviews all outputs for accuracy, tone, and formatting

Key features include simultaneous generation of blog, social, and email content, AI-powered editorial review with per-channel correction notes, one-click ZIP export of all campaign assets, and per-channel regeneration when outputs need revision.

Built on Next.js 14 and FastAPI with an OpenAI-compatible API integration. Target users are marketing teams, content strategists, and growth marketers who need to move fast without sacrificing quality.`;

export default function HomePage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [text, setText] = useState("");
  const [url, setUrl] = useState("");
  const [tone, setTone] = useState<Tone>("professional");
  const [loading, setLoading] = useState(false);
  const [scraping, setScraping] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeInput, setActiveInput] = useState<"text" | "url">("text");

  if (status === "loading") {
    return (
      <div className="min-h-screen bg-[#080808] flex items-center justify-center">
        <div className="w-5 h-5 border border-[#C9A84C] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }
  if (status === "unauthenticated") {
    router.replace("/login");
    return null;
  }

  const handleScrapeUrl = async () => {
    if (!url.trim()) return;
    setScraping(true);
    setError(null);
    try {
      const res = await fetch("/api/scrape", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: url.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Scrape failed");
      setText(data.text);
      setActiveInput("text");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to scrape URL");
    } finally {
      setScraping(false);
    }
  };

  const handleGenerate = async () => {
    if (!text.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const result = await runCampaign(text.trim(), tone);
      saveToHistory(result, text.trim(), tone);
      sessionStorage.setItem("campaignResult", JSON.stringify(result));
      sessionStorage.setItem("campaignSource", text.trim());
      sessionStorage.setItem("campaignTone", tone);
      router.push("/dashboard");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Campaign generation failed");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#080808] text-[#F5F0E8]">
      <nav className="border-b border-[#141414] px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-7 h-7 border border-[#C9A84C]/40 rotate-45 flex items-center justify-center">
            <span className="text-[#C9A84C] text-xs font-bold rotate-[-45deg]" style={{fontFamily:"'Playfair Display',serif"}}>CP</span>
          </div>
          <span className="font-semibold text-sm tracking-wide" style={{fontFamily:"'Playfair Display',serif"}}>CampaignPilot</span>
          <div className="h-3 w-px bg-[#242424] mx-1" />
          <span className="text-[10px] tracking-[0.2em] uppercase text-[#4A4540]">AI</span>
        </div>
        <div className="flex items-center gap-4">
          <button onClick={() => router.push("/history")} className="flex items-center gap-2 text-xs tracking-widest uppercase text-[#9A9080] hover:text-[#C9A84C] transition-colors">
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
            History
          </button>
          <div className="h-3 w-px bg-[#242424]" />
          <div className="flex items-center gap-2">
            {session?.user?.image && (
              <Image src={session.user.image} alt={session.user.name || "User"} width={24} height={24} className="rounded-full" />
            )}
            <span className="text-xs text-[#9A9080] hidden sm:block">{session?.user?.name?.split(" ")[0]}</span>
            <button onClick={() => signOut({ callbackUrl: "/login" })} className="text-xs tracking-widest uppercase text-[#4A4540] hover:text-[#C9A84C] transition-colors ml-1">Exit</button>
          </div>
        </div>
      </nav>

      <div className="max-w-3xl mx-auto px-6 py-16">
        <div className="text-center mb-14">
          <div className="flex items-center justify-center gap-3 mb-6">
            <div className="h-px flex-1 bg-gradient-to-r from-transparent to-[#C9A84C]/30" />
            <span className="text-[10px] tracking-[0.3em] uppercase text-[#C9A84C]/60">Autonomous Content Factory</span>
            <div className="h-px flex-1 bg-gradient-to-l from-transparent to-[#C9A84C]/30" />
          </div>
          <h1 className="text-5xl sm:text-6xl font-bold text-[#F5F0E8] mb-4 leading-none tracking-tight" style={{fontFamily:"'Playfair Display',serif"}}>
            One brief.<br />
            <span style={{background:"linear-gradient(135deg,#8B6E2E,#C9A84C,#E8C97A)",WebkitBackgroundClip:"text",WebkitTextFillColor:"transparent"}}>Three channels.</span>
          </h1>
          <p className="text-[#9A9080] text-base mt-4 max-w-lg mx-auto leading-relaxed">Paste your source material and three AI agents collaborate to produce a complete, fact-checked marketing campaign.</p>
          <div className="flex items-center justify-center gap-0 mt-8">
            {[{icon:"◈",label:"Research"},{icon:"◇",label:"Copywriter"},{icon:"◉",label:"Editor"}].map((agent,i)=>(
              <div key={i} className="flex items-center">
                <div className="flex flex-col items-center px-5">
                  <span className="text-xl mb-1 text-[#C9A84C]/40">{agent.icon}</span>
                  <span className="text-[9px] tracking-[0.2em] uppercase text-[#4A4540]">{agent.label}</span>
                </div>
                {i<2&&<div className="w-8 h-px bg-[#C9A84C]/20"/>}
              </div>
            ))}
          </div>
        </div>

        <div className="bg-[#0e0e0e] border border-[#1a1a1a] p-8 relative">
          {/* Corner accents */}
          {["-top-px -left-px border-t border-l","-top-px -right-px border-t border-r","-bottom-px -left-px border-b border-l","-bottom-px -right-px border-b border-r"].map((cls,i)=>(
            <div key={i} className={`absolute ${cls} w-5 h-5 border-[#C9A84C]/30`} />
          ))}

          {/* Input toggle */}
          <div className="flex gap-1 mb-6 bg-[#0a0a0a] border border-[#1a1a1a] p-1 w-fit">
            {[{id:"text" as const,label:"Paste Text"},{id:"url" as const,label:"From URL"}].map(tab=>(
              <button key={tab.id} onClick={()=>setActiveInput(tab.id)} className={`px-4 py-1.5 text-xs tracking-widest uppercase transition-all ${activeInput===tab.id?"bg-[#C9A84C]/10 text-[#C9A84C] border border-[#C9A84C]/20":"text-[#4A4540] hover:text-[#9A9080]"}`}>{tab.label}</button>
            ))}
          </div>

          {activeInput==="url"&&(
            <div className="mb-5">
              <label className="block text-[10px] tracking-[0.2em] uppercase text-[#4A4540] mb-2">Website URL</label>
              <div className="flex gap-2">
                <input type="url" value={url} onChange={e=>setUrl(e.target.value)} placeholder="https://example.com/product-page" className="flex-1 luxury-input px-4 py-3 text-sm" onKeyDown={e=>e.key==="Enter"&&handleScrapeUrl()} />
                <button onClick={handleScrapeUrl} disabled={scraping||!url.trim()} className="btn-gold px-5 py-3 flex items-center gap-2 disabled:opacity-50">
                  {scraping?<div className="w-3.5 h-3.5 border border-black border-t-transparent rounded-full animate-spin"/>:<svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"/></svg>}
                  {scraping?"Fetching":"Fetch"}
                </button>
              </div>
              <p className="text-[11px] text-[#4A4540] mt-1.5">We extract the text content automatically.</p>
            </div>
          )}

          <div className="mb-6">
            <div className="flex items-center justify-between mb-2">
              <label className="text-[10px] tracking-[0.2em] uppercase text-[#4A4540]">{activeInput==="url"&&text?"Extracted Content":"Source Material"}</label>
              <button onClick={()=>setText(SAMPLE_TEXT)} className="text-[10px] tracking-widest uppercase text-[#4A4540] hover:text-[#C9A84C] transition-colors">Load Sample ↗</button>
            </div>
            <textarea value={text} onChange={e=>setText(e.target.value)} placeholder="Paste your product brief, press release, landing page copy, or any source material here…" rows={9} className="w-full luxury-input px-4 py-3.5 text-sm leading-relaxed resize-none" />
            <div className="flex justify-between mt-1.5">
              <span className="text-[11px] text-[#2a2520]">{text.length} chars</span>
              {text.trim()&&<span className="text-[11px] text-[#2a2520]">~{text.trim().split(/\s+/).length} words</span>}
            </div>
          </div>

          <div className="mb-8">
            <label className="block text-[10px] tracking-[0.2em] uppercase text-[#4A4540] mb-3">Campaign Tone</label>
            <div className="grid grid-cols-4 gap-2">
              {TONES.map(t=>(
                <button key={t.value} onClick={()=>setTone(t.value)} className={`relative p-3 text-left border transition-all duration-200 ${tone===t.value?"border-[#C9A84C]/50 bg-[#C9A84C]/5":"border-[#1a1a1a] hover:border-[#2a2520]"}`}>
                  {tone===t.value&&<div className="absolute top-2 right-2 w-1.5 h-1.5 rounded-full bg-[#C9A84C]"/>}
                  <div className={`text-xs font-semibold mb-0.5 ${tone===t.value?"text-[#C9A84C]":"text-[#F5F0E8]"}`}>{t.label}</div>
                  <div className="text-[10px] text-[#4A4540]">{t.sub}</div>
                </button>
              ))}
            </div>
          </div>

          {error&&<div className="mb-5 border border-red-900/40 bg-red-950/20 px-4 py-3 text-sm text-red-400">{error}</div>}

          <button onClick={handleGenerate} disabled={loading||!text.trim()} className="btn-gold w-full py-4 flex items-center justify-center gap-3 text-sm">
            {loading?<><div className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full animate-spin"/>Agents working…</>:<><svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z"/></svg>Generate Campaign</>}
          </button>
        </div>

        <div className="grid grid-cols-3 gap-3 mt-5">
          {[{icon:"◈",label:"Blog Post",desc:"~500 words"},{icon:"◇",label:"Social Thread",desc:"5 posts"},{icon:"◉",label:"Email Teaser",desc:"1 paragraph"}].map(o=>(
            <div key={o.label} className="border border-[#141414] p-3 text-center">
              <span className="text-[#C9A84C]/40 text-base block mb-1">{o.icon}</span>
              <div className="text-xs text-[#9A9080] font-medium">{o.label}</div>
              <div className="text-[10px] text-[#4A4540] mt-0.5">{o.desc}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
