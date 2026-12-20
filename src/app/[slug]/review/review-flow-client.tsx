"use client";

/**
 * ReviewFlowClient — 3-step customer review experience:
 *
 *  Step 1: RATE       — tap a star (land here directly)
 *  Step 2: HIGHLIGHTS — what stood out? (optional, auto-advance)
 *  Step 3: DRAFTS     — pick one → copies + opens Google simultaneously
 *
 *  Negative path: RATE → NEGATIVE (private feedback form)
 */

import React, { useState, useCallback, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Star,
  Check,
  ArrowLeft,
  MessageSquare,
  Sparkles,
  ExternalLink,
} from "lucide-react";

interface ReviewConfig {
  slug: string;
  merchantId: string;
  displayName: string;
  logoUrl: string | null;
  bannerUrl: string | null;
  primaryColor: string;
  accentColor: string;
  placeId: string | null;
  reviewUrl: string | null;
  highlights: string[];
  seoKeywords: string | null;
  languages: { code: string; name: string }[];
}

type Step = "rate" | "highlights" | "drafts" | "negative" | "done";

interface Props {
  slug: string;
  config: ReviewConfig | null;
  apiBase: string;
}

const slide = {
  initial: { opacity: 0, x: 40 },
  animate: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: -40 },
  transition: { duration: 0.25, ease: "easeOut" },
};

const PRIMARY = "#7C3AED";
const STAR_LABELS = ["", "Poor", "Fair", "Good", "Great", "Excellent!"];

export function ReviewFlowClient({ slug, config, apiBase }: Props) {
  const primary = config?.primaryColor || PRIMARY;

  const [step, setStep]                     = useState<Step>("rate");
  const [rating, setRating]                 = useState(0);
  const [hovered, setHovered]               = useState(0);
  const [language, setLanguage]             = useState("en");
  const [selectedHighlights, setSelected]   = useState<string[]>([]);
  const [drafts, setDrafts]                 = useState<string[]>([]);
  const [generating, setGenerating]         = useState(false);
  const [negativeFeedback, setNegFeedback]  = useState("");
  const [negativeSent, setNegSent]          = useState(false);
  const [merchantId, setMerchantId]         = useState(config?.merchantId || "");

  // Auto-detect browser language
  useEffect(() => {
    if (!config) return;
    setMerchantId(config.merchantId);
    const supported = config.languages?.map(l => l.code) || ["en"];
    const browserLang = typeof navigator !== "undefined"
      ? navigator.language.split("-")[0]
      : "en";
    setLanguage(supported.includes(browserLang) ? browserLang : "en");
  }, [config]);

  // Track scan on mount
  useEffect(() => {
    if (!config) return;
    fetch(`${apiBase}/v1/public/review/${slug}/track`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventType: "scan", merchantId: config.merchantId }),
    }).catch(() => {});
  }, [slug, config, apiBase]);

  const track = useCallback((eventType: string, extra?: object) => {
    fetch(`${apiBase}/v1/public/review/${slug}/track`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventType, merchantId, rating, language, ...extra }),
    }).catch(() => {});
  }, [apiBase, slug, merchantId, rating, language]);

  const handleRateSelect = useCallback((r: number) => {
    setRating(r);
    if (r <= 3) {
      setStep("negative");
    } else {
      setStep("highlights");
    }
  }, []);

  const generate = useCallback(async (highlights: string[]) => {
    setGenerating(true);
    setStep("drafts");
    try {
      const res = await fetch(`${apiBase}/v1/public/review/${slug}/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating, highlights, language }),
      });
      const json = await res.json();
      if (json.data?.mode === "positive") {
        setDrafts(json.data.reviews || []);
      }
    } catch {
      setDrafts([
        "Had a wonderful experience here! The food was absolutely delicious and the staff were incredibly warm. Definitely coming back!",
        "Really enjoyed my visit — great atmosphere, friendly team, and everything was spot on. Highly recommend!",
        "One of the best places I've been to. Everything from the food to the service was excellent. 5 stars!",
      ]);
    } finally {
      setGenerating(false);
    }
    track("generate");
  }, [apiBase, slug, rating, language, track]);

  const handleGoToDrafts = useCallback(() => {
    generate(selectedHighlights);
  }, [generate, selectedHighlights]);

  // Single tap: copy + open Google simultaneously + done
  const handleSelectAndPost = useCallback(async (draft: string) => {
    try {
      await navigator.clipboard.writeText(draft);
    } catch {
      // clipboard may fail on some browsers — still open Google
    }
    if (config?.reviewUrl) {
      window.open(config.reviewUrl, "_blank");
    }
    track("copy");
    setStep("done");
  }, [config, track]);

  const toggleHighlight = useCallback((h: string) => {
    setSelected(prev =>
      prev.includes(h) ? prev.filter(x => x !== h) : [...prev, h]
    );
  }, []);

  const displayName = config?.displayName || "this restaurant";
  const highlights  = config?.highlights  || [];

  if (!config) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-950 text-white">
        <p className="text-gray-400">Review page not found.</p>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen flex flex-col items-center justify-start bg-gray-950 text-white"
      style={{ fontFamily: "Inter, system-ui, sans-serif" }}
    >
      {/* Brand header */}
      <header className="w-full max-w-sm pt-10 pb-4 px-6 flex flex-col items-center gap-3">
        {config.logoUrl ? (
          <img
            src={config.logoUrl}
            alt={displayName}
            className="w-16 h-16 rounded-2xl object-cover shadow-lg"
          />
        ) : (
          <div
            className="w-16 h-16 rounded-2xl flex items-center justify-center text-2xl font-bold shadow-lg"
            style={{ background: primary }}
          >
            {displayName[0]}
          </div>
        )}
        <p className="text-sm font-medium text-gray-400 tracking-wide uppercase">
          {displayName}
        </p>
      </header>

      {/* Step content */}
      <main className="w-full max-w-sm flex-1 px-5 pb-10">
        <AnimatePresence mode="wait">

          {/* ── RATE ── */}
          {step === "rate" && (
            <motion.div key="rate" {...slide} className="flex flex-col gap-8 mt-6">
              <div className="text-center">
                <h1 className="text-2xl font-bold leading-tight">How was your visit?</h1>
                <p className="text-gray-400 mt-2 text-sm">
                  {hovered > 0 ? STAR_LABELS[hovered] : "Tap a star to rate"}
                </p>
              </div>
              <div className="flex justify-center gap-3">
                {[1, 2, 3, 4, 5].map(s => (
                  <button
                    key={s}
                    onMouseEnter={() => setHovered(s)}
                    onMouseLeave={() => setHovered(0)}
                    onTouchStart={() => setHovered(s)}
                    onClick={() => handleRateSelect(s)}
                    className="transition-transform active:scale-90"
                  >
                    <Star
                      size={48}
                      fill={(hovered || rating) >= s ? "#FBBF24" : "none"}
                      stroke={(hovered || rating) >= s ? "#FBBF24" : "#4B5563"}
                      strokeWidth={1.5}
                    />
                  </button>
                ))}
              </div>
            </motion.div>
          )}

          {/* ── HIGHLIGHTS ── */}
          {step === "highlights" && (
            <motion.div key="highlights" {...slide} className="flex flex-col gap-6 mt-4">
              <BackButton onClick={() => setStep("rate")} />
              <div className="text-center">
                <h2 className="text-xl font-bold">What stood out?</h2>
                <p className="text-gray-400 mt-1 text-sm">Optional — tap anything that applies</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {highlights.map(h => {
                  const active = selectedHighlights.includes(h);
                  return (
                    <button
                      key={h}
                      onClick={() => toggleHighlight(h)}
                      className={`px-4 py-2 rounded-full text-sm font-medium border transition-all active:scale-95 ${
                        active ? "border-transparent text-white" : "border-gray-700 text-gray-300"
                      }`}
                      style={active ? { background: primary } : {}}
                    >
                      {h}
                    </button>
                  );
                })}
              </div>
              <button
                onClick={handleGoToDrafts}
                className="w-full py-4 rounded-2xl font-semibold text-white text-base flex items-center justify-center gap-2 transition-all active:scale-95"
                style={{ background: primary }}
              >
                <Sparkles size={18} />
                Write my review →
              </button>
            </motion.div>
          )}

          {/* ── DRAFTS ── */}
          {step === "drafts" && (
            <motion.div key="drafts" {...slide} className="flex flex-col gap-4 mt-4">
              <BackButton onClick={() => setStep("highlights")} />
              <div className="text-center">
                <h2 className="text-xl font-bold">Pick your review</h2>
                <p className="text-gray-400 mt-1 text-sm">
                  {config.reviewUrl
                    ? "Tap one — it copies and opens Google"
                    : "Tap one to copy it"}
                </p>
              </div>

              {generating ? (
                <div className="flex flex-col gap-3 mt-2">
                  {[0, 1, 2].map(i => (
                    <div
                      key={i}
                      className="h-24 rounded-2xl bg-gray-800 border border-gray-700 animate-pulse"
                      style={{ opacity: 1 - i * 0.2 }}
                    />
                  ))}
                  <p className="text-center text-sm text-gray-500 mt-2 flex items-center justify-center gap-2">
                    <Sparkles size={14} className="animate-pulse" style={{ color: primary }} />
                    Crafting your review…
                  </p>
                </div>
              ) : (
                drafts.map((d, i) => (
                  <button
                    key={i}
                    onClick={() => handleSelectAndPost(d)}
                    className="w-full text-left p-4 rounded-2xl bg-gray-800 border border-gray-700 hover:border-gray-500 active:scale-[0.98] transition-all group"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-semibold uppercase tracking-wide" style={{ color: primary }}>
                        Option {i + 1}
                      </span>
                      <span className="flex items-center gap-1 text-xs text-gray-500 group-hover:text-gray-300 transition-colors">
                        {config.reviewUrl ? (
                          <><ExternalLink size={12} /> Tap to post</>
                        ) : (
                          <><Check size={12} /> Tap to copy</>
                        )}
                      </span>
                    </div>
                    <p className="text-sm text-gray-200 leading-relaxed">{d}</p>
                  </button>
                ))
              )}
            </motion.div>
          )}

          {/* ── NEGATIVE ── */}
          {step === "negative" && (
            <motion.div key="negative" {...slide} className="flex flex-col gap-6 mt-4">
              <BackButton onClick={() => setStep("rate")} />
              <div className="text-center">
                <MessageSquare size={32} className="mx-auto mb-3 text-gray-400" />
                <h2 className="text-xl font-bold">We're sorry to hear that</h2>
                <p className="text-gray-400 mt-1 text-sm">
                  Tell us what went wrong — we'll make it right.
                </p>
              </div>
              {!negativeSent ? (
                <>
                  <textarea
                    value={negativeFeedback}
                    onChange={e => setNegFeedback(e.target.value)}
                    placeholder="What could we have done better?"
                    rows={4}
                    className="w-full bg-gray-800 border border-gray-700 rounded-xl p-4 text-sm text-gray-200 resize-none placeholder-gray-500 focus:outline-none focus:border-gray-500"
                  />
                  <button
                    onClick={() => {
                      setNegSent(true);
                      track("negative_feedback");
                    }}
                    disabled={negativeFeedback.trim().length < 5}
                    className="w-full py-4 rounded-2xl font-semibold text-white text-base transition-all active:scale-95 disabled:opacity-50"
                    style={{ background: primary }}
                  >
                    Send feedback
                  </button>
                </>
              ) : (
                <div className="text-center py-8">
                  <div className="w-16 h-16 rounded-full bg-green-900/40 border border-green-500/40 flex items-center justify-center mx-auto mb-4">
                    <Check size={28} className="text-green-400" />
                  </div>
                  <p className="font-semibold text-white">Thank you for the feedback</p>
                  <p className="text-gray-400 text-sm mt-1">The team will look into this and reach out.</p>
                </div>
              )}
            </motion.div>
          )}

          {/* ── DONE ── */}
          {step === "done" && (
            <motion.div
              key="done"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.3, ease: "easeOut" }}
              className="flex flex-col items-center gap-6 mt-10 text-center"
            >
              <div
                className="w-20 h-20 rounded-full flex items-center justify-center shadow-xl"
                style={{ background: primary }}
              >
                <Check size={36} className="text-white" strokeWidth={3} />
              </div>
              <div>
                <h2 className="text-2xl font-bold">Thank you! 🙏</h2>
                <p className="text-gray-400 mt-2 text-sm leading-relaxed">
                  Your review helps {displayName} grow and helps others discover a great place.
                </p>
              </div>
              <div className="flex gap-1 mt-2">
                {[1, 2, 3, 4, 5].map(s => (
                  <Star
                    key={s}
                    size={28}
                    fill={s <= rating ? "#FBBF24" : "#374151"}
                    stroke="none"
                  />
                ))}
              </div>
              <p className="text-xs text-gray-600 mt-4">Powered by Retilo</p>
            </motion.div>
          )}

        </AnimatePresence>
      </main>
    </div>
  );
}

function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-1 text-sm text-gray-500 hover:text-gray-300 transition-colors mb-2"
    >
      <ArrowLeft size={16} />
      Back
    </button>
  );
}
