"use client";
import type { GeneratedContent, ChannelReview } from "@/lib/types";

interface Props {
  content: GeneratedContent;
  review: ChannelReview;
  onRegenerate: () => void;
  regenerating: boolean;
}

function renderEmail(text: string) {
  const lines = text.split(/\n\n+/);
  return lines.map((para, i) => {
    // Subject line
    if (para.startsWith("Subject:")) {
      return (
        <div key={i} className="mb-4 pb-4 border-b border-[#1a1a1a]">
          <span className="text-[9px] tracking-widest uppercase text-[#4A4540] mr-2">Subject</span>
          <span className="text-sm font-semibold text-[#F5F0E8]">{para.replace("Subject:", "").trim()}</span>
        </div>
      );
    }
    // Salutation
    if (para.startsWith("Hi ") || para.startsWith("Dear ") || para.startsWith("Hello ")) {
      return (
        <p key={i} className="text-sm text-[#C9A84C]/80 font-medium mb-3">{para}</p>
      );
    }
    // Sign off
    if (para.startsWith("Warm regards") || para.startsWith("Best regards") || para.startsWith("Sincerely")) {
      return (
        <div key={i} className="mt-4 pt-4 border-t border-[#1a1a1a]">
          <p className="text-sm text-[#9A9080] whitespace-pre-line">{para}</p>
        </div>
      );
    }
    // P.S.
    if (para.startsWith("P.S.")) {
      return (
        <div key={i} className="mt-3 bg-[#C9A84C]/5 border border-[#C9A84C]/10 px-4 py-3">
          <p className="text-xs text-[#C9A84C]/70 italic">{para}</p>
        </div>
      );
    }
    // CTA paragraph
    if (para.toLowerCase().includes("click") || para.toLowerCase().includes("sign up") || para.toLowerCase().includes("get started") || para.toLowerCase().includes("learn more") || para.toLowerCase().includes("try")) {
      return (
        <div key={i} className="my-4">
          <p className="text-sm text-[#9A9080] leading-relaxed mb-3">{para}</p>
          <button className="btn-gold px-6 py-2.5 text-xs tracking-widest uppercase">
            Get Started →
          </button>
        </div>
      );
    }
    // Regular paragraph
    return (
      <p key={i} className="text-sm text-[#9A9080] leading-relaxed mb-3">{para}</p>
    );
  });
}

export default function EmailPreview({ content, review, onRegenerate, regenerating }: Props) {
  const wordCount = content.email_teaser.split(/\s+/).filter(Boolean).length;

  return (
    <div className="space-y-4">
      {/* Review badge */}
      <div className={`flex items-center justify-between px-4 py-2.5 border ${
        review.approved
          ? "border-emerald-900/40 bg-emerald-950/10"
          : "border-red-900/40 bg-red-950/10"
      }`}>
        <span className={`text-[10px] tracking-widest uppercase font-semibold ${
          review.approved ? "text-emerald-500" : "text-red-500"
        }`}>
          {review.approved ? "✓ Approved" : "✗ Needs Revision"}
          {!review.approved && review.correction_note && (
            <span className="font-normal text-red-400/60 ml-2 hidden sm:inline">
              — {review.correction_note}
            </span>
          )}
        </span>
        <button
          onClick={onRegenerate}
          disabled={regenerating}
          className="btn-ghost flex items-center gap-1.5 px-3 py-1.5 text-[10px] tracking-widest uppercase disabled:opacity-40"
        >
          {regenerating
            ? <div className="w-3 h-3 border border-[#4A4540] border-t-transparent rounded-full animate-spin" />
            : "↺"}
          {regenerating ? "Regenerating" : "Regenerate"}
        </button>
      </div>

      {/* Issues */}
      {!review.approved && review.issues.length > 0 && (
        <div className="border border-red-900/30 p-3">
          {review.issues.map((issue, i) => (
            <p key={i} className="text-xs text-red-400/70">• {issue}</p>
          ))}
        </div>
      )}

      {/* Email mockup */}
      <div className="border border-[#1a1a1a]">
        {/* Email chrome header */}
        <div className="bg-[#0a0a0a] border-b border-[#141414] px-5 py-3 space-y-1.5">
          {[
            { label: "From", val: "CampaignPilot AI <hello@campaignpilot.ai>" },
            { label: "To",   val: "your-subscriber-list@company.com" },
          ].map(row => (
            <div key={row.label} className="flex items-center gap-3">
              <span className="text-[9px] tracking-widest uppercase text-[#2a2520] w-6">{row.label}</span>
              <span className="text-xs text-[#4A4540] truncate">{row.val}</span>
            </div>
          ))}
        </div>

        {/* Toolbar */}
        <div className="bg-[#0a0a0a] border-b border-[#0e0e0e] px-5 py-2 flex items-center gap-3">
          {["Reply", "Forward", "Archive"].map(action => (
            <button key={action} className="text-[9px] tracking-widest uppercase text-[#2a2520] hover:text-[#4A4540] transition-colors">
              {action}
            </button>
          ))}
        </div>

        {/* Email body */}
        <div className="bg-[#0e0e0e] p-7">
          {/* Header ornament */}
          <div className="flex items-center gap-3 mb-6">
            <div className="h-px flex-1 bg-[#C9A84C]/15" />
            <div className="w-5 h-5 border border-[#C9A84C]/30 rotate-45 flex items-center justify-center">
              <span className="text-[#C9A84C]/60 text-[8px] rotate-[-45deg]">✦</span>
            </div>
            <div className="h-px flex-1 bg-[#C9A84C]/15" />
          </div>

          {/* Rendered email content */}
          <div>{renderEmail(content.email_teaser)}</div>
        </div>

        {/* Email footer */}
        <div className="bg-[#0a0a0a] border-t border-[#141414] px-5 py-4">
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-[10px] text-[#2a2520]">
                You received this because you subscribed to our updates.
              </p>
              <div className="flex gap-3">
                {["Unsubscribe", "Manage Preferences", "View in Browser"].map(link => (
                  <span key={link} className="text-[10px] text-[#2a2520] underline cursor-pointer hover:text-[#4A4540] transition-colors">
                    {link}
                  </span>
                ))}
              </div>
            </div>
            <div className="w-6 h-6 border border-[#C9A84C]/20 rotate-45 flex items-center justify-center flex-shrink-0">
              <span className="text-[#C9A84C]/30 text-[8px] rotate-[-45deg]" style={{fontFamily:"'Playfair Display',serif"}}>CP</span>
            </div>
          </div>
        </div>
      </div>

      <p className="text-center text-[10px] text-[#2a2520]">{wordCount} words</p>
    </div>
  );
}