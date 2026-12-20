"use client";

/**
 * ReviewFlowClient — the full 8-step customer review experience:
 *
 *  Step 1: SCAN  — lands here (auto, shows brand)
 *  Step 2: RATE  — 1-5 star tap
 *  Step 3: LANG  — language picker
 *  Step 4: HIGHLIGHTS — multi-select chips (happy path only)
 *  Step 5: DRAFTS — 3 AI review options (happy) | private feedback (sad)
 *  Step 6: COPY  — clipboard + open Google Maps
 *  Step 7: DONE  — confirmation screen
 */

import React, { useState, useCallback, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Star,
  Copy,
  Check,
  ChevronRight,
  Globe,
  ArrowLeft,
  MessageSquare,
  ExternalLink,
  Sparkles,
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

type Step = "land" | "rate" | "lang" | "highlights" | "drafts" | "negative" | "copy" | "done";

interface Props {
  slug: string;
  config: ReviewConfig | null;
  apiBase: string;
}

const slide = {
  initial: { opacity: 0, x: 40 },
  animate: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: -40 },
  transition: { duration: 0.28, ease: "easeOut" },
};

const PRIMARY = "#7C3AED";
const STAR_LABELS = ["", "Poor", "Fair", "Good", "Great", "Excellent"];

export function ReviewFlowClient({ slug, config, apiBase }: Props) {
  const primary = config?.primaryColor || PRIMARY;

  const [step, setStep] = useState<Step>("land");
  const [rating, setRating] = useState(0);
  const [hovered, setHovered] = useState(0);
  const [language, setLanguage] = useState("en");
  const [selectedHighlights, setSelectedHighlights] = useState<string[]>([]);
  const [drafts, setDrafts] = useState<string[]>([]);
  const [generating, setGenerating] = useState(false);
  const [chosenDraft, setChosenDraft] = useState("");
  const [copied, setCopied] = useState(false);
  const [negativeFeedback, setNegativeFeedback] = useState("");
  const [negativeSent, setNegativeSent] = useState(false);
  const [merchantId, setMerchantId] = useState(config?.merchantId || "");

  // Track scan on mount
  useEffect(() => {
    if (!config) return;
    setMerchantId(config.merchantId);
    fetch(`${apiBase}/v1/public/review/${slug}/track`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventType: "scan", merchantId: config.merchantId }),
    }).catch(() => {});
  }, [slug, config, apiBase]);

  const advance = useCallback(
    (toStep: Step) => setStep(toStep),
    []
  );

  const handleRateSelect = useCallback((r: number) => {
    setRating(r);
    // Skip lang/highlights for negative
    if (r <= 3) {
      setStep("negative");
    } else {
      setStep("lang");
    }
  }, []);

  const handleGenerate = useCallback(async () => {
    setGenerating(true);
    try {
      const res = await fetch(`${apiBase}/v1/public/review/${slug}/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating, highlights: selectedHighlights, language }),
      });
      const json = await res.json();
      if (json.data?.mode === "positive") {
        setDrafts(json.data.reviews || []);
        setStep("drafts");
      }
    } catch {
      // fallback generic drafts
      setDrafts([
        "Had a wonderful experience here! The food was absolutely delicious and the service was top-notch. Definitely coming back soon.",
        "Really enjoyed my visit. Great atmosphere and the staff were super friendly. Would highly recommend to anyone looking for a great meal.",
        "One of the best places I've visited in a while. Everything was perfect from start to finish. 5 stars without hesitation!",
      ]);
      setStep("drafts");
    } finally {
      setGenerating(false);
    }
    // Track generate event
    fetch(`${apiBase}/v1/public/review/${slug}/track`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventType: "generate", merchantId, rating, language }),
    }).catch(() => {});
  }, [apiBase, slug, rating, selectedHighlights, language, merchantId]);

  const handleSelectDraft = useCallback((draft: string) => {
    setChosenDraft(draft);
    setStep("copy");
  }, []);

  const handleCopy = useCallback(async () => {
    if (!chosenDraft) return;
    try {
      await navigator.clipboard.writeText(chosenDraft);
      setCopied(true);
      // Track copy
      fetch(`${apiBase}/v1/public/review/${slug}/track`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventType: "copy", merchantId, rating, language }),
      }).catch(() => {});
      setTimeout(() => setStep("done"), 800);
    } catch {
      setCopied(false);
    }
  }, [chosenDraft, apiBase, slug, merchantId, rating, language]);

  const handleOpenGoogle = useCallback(() => {
    if (config?.reviewUrl) {
      window.open(config.reviewUrl, "_blank");
    }
    setStep("done");
  }, [config]);

  const toggleHighlight = useCallback((h: string) => {
    setSelectedHighlights((prev) =>
      prev.includes(h) ? prev.filter((x) => x !== h) : [...prev, h]
    );
  }, []);

  const displayName = config?.displayName || "this restaurant";
  const highlights = config?.highlights || [];
  const languages = config?.languages || [
    { code: "en", name: "English" },
    { code: "hi", name: "Hindi" },
  ];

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
          {/* ── LAND ── */}
          {step === "land" && (
            <motion.div key="land" {...slide} className="flex flex-col gap-6 mt-4">
              <div className="text-center">
                <h1 className="text-2xl font-bold leading-tight">
                  How was your visit?
                </h1>
                <p className="text-gray-400 mt-2 text-sm">
                  Takes 10 seconds. No app needed.
                </p>
              </div>
              <button
                onClick={() => advance("rate")}
                className="w-full py-4 rounded-2xl font-semibold text-white text-base transition-all active:scale-95"
                style={{ background: primary }}
              >
                Rate your experience →
              </button>
            </motion.div>
          )}

          {/* ── RATE ── */}
          {step === "rate" && (
            <motion.div key="rate" {...slide} className="flex flex-col gap-8 mt-4">
              <div className="text-center">
                <h2 className="text-xl font-bold">Tap to rate</h2>
                <p className="text-gray-400 mt-1 text-sm">
                  {hovered > 0 ? STAR_LABELS[hovered] : "How many stars?"}
                </p>
              </div>
              <div className="flex justify-center gap-3">
                {[1, 2, 3, 4, 5].map((s) => (
                  <button
                    key={s}
                    onMouseEnter={() => setHovered(s)}
                    onMouseLeave={() => setHovered(0)}
                    onTouchStart={() => setHovered(s)}
                    onClick={() => handleRateSelect(s)}
                    className="transition-transform active:scale-90"
                  >
                    <Star
                      size={44}
                      fill={(hovered || rating) >= s ? "#FBBF24" : "none"}
                      stroke={(hovered || rating) >= s ? "#FBBF24" : "#4B5563"}
                      strokeWidth={1.5}
                    />
                  </button>
                ))}
              </div>
              {rating > 0 && (
                <p className="text-center text-sm text-gray-400">
                  You selected {rating} star{rating !== 1 ? "s" : ""}
                </p>
              )}
            </motion.div>
          )}

          {/* ── LANG ── */}
          {step === "lang" && (
            <motion.div key="lang" {...slide} className="flex flex-col gap-6 mt-4">
              <BackButton onClick={() => setStep("rate")} />
              <div className="text-center">
                <Globe size={32} className="mx-auto mb-3 text-gray-400" />
                <h2 className="text-xl font-bold">Write in which language?</h2>
              </div>
              <div className="flex flex-col gap-2">
                {languages.map((l) => (
                  <button
                    key={l.code}
                    onClick={() => { setLanguage(l.code); advance("highlights"); }}
                    className={`w-full py-3.5 px-4 rounded-xl text-sm font-medium text-left transition-all border ${
                      language === l.code
                        ? "border-transparent text-white"
                        : "border-gray-700 text-gray-300 hover:border-gray-500"
                    }`}
                    style={language === l.code ? { background: primary } : {}}
                  >
                    {l.name}
                  </button>
                ))}
              </div>
            </motion.div>
          )}

          {/* ── HIGHLIGHTS ── */}
          {step === "highlights" && (
            <motion.div key="highlights" {...slide} className="flex flex-col gap-6 mt-4">
              <BackButton onClick={() => setStep("lang")} />
              <div className="text-center">
                <h2 className="text-xl font-bold">What stood out?</h2>
                <p className="text-gray-400 mt-1 text-sm">Pick anything that applies</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {highlights.map((h) => {
                  const active = selectedHighlights.includes(h);
                  return (
                    <button
                      key={h}
                      onClick={() => toggleHighlight(h)}
                      className={`px-4 py-2 rounded-full text-sm font-medium border transition-all active:scale-95 ${
                        active
                          ? "border-transparent text-white"
                          : "border-gray-700 text-gray-300"
                      }`}
                      style={active ? { background: primary } : {}}
                    >
                      {h}
                    </button>
                  );
                })}
              </div>
              <button
                onClick={handleGenerate}
                disabled={generating}
                className="w-full py-4 rounded-2xl font-semibold text-white text-base flex items-center justify-center gap-2 transition-all active:scale-95 disabled:opacity-70"
                style={{ background: primary }}
              >
                {generating ? (
                  <>
                    <Sparkles size={18} className="animate-pulse" />
                    Crafting your review…
                  </>
                ) : (
                  <>
                    <Sparkles size={18} />
                    Generate review options
                    <ChevronRight size={18} />
                  </>
                )}
              </button>
            </motion.div>
          )}

          {/* ── DRAFTS ── */}
          {step === "drafts" && (
            <motion.div key="drafts" {...slide} className="flex flex-col gap-5 mt-4">
              <BackButton onClick={() => setStep("highlights")} />
              <div className="text-center">
                <h2 className="text-xl font-bold">Pick your review</h2>
                <p className="text-gray-400 mt-1 text-sm">
                  Tap one to copy it — then paste on Google
                </p>
              </div>
              {drafts.map((d, i) => (
                <button
                  key={i}
                  onClick={() => handleSelectDraft(d)}
                  className="w-full text-left p-4 rounded-2xl bg-gray-800 border border-gray-700 hover:border-gray-500 active:scale-[0.98] transition-all"
                >
                  <span className="text-xs font-semibold uppercase tracking-wide mb-2 block"
                    style={{ color: primary }}>
                    Option {i + 1}
                  </span>
                  <p className="text-sm text-gray-200 leading-relaxed">{d}</p>
                </button>
              ))}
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
                    onChange={(e) => setNegativeFeedback(e.target.value)}
                    placeholder="What could we have done better?"
                    rows={4}
                    className="w-full bg-gray-800 border border-gray-700 rounded-xl p-4 text-sm text-gray-200 resize-none placeholder-gray-500 focus:outline-none focus:border-gray-500"
                  />
                  <button
                    onClick={() => {
                      setNegativeSent(true);
                      fetch(`${apiBase}/v1/public/review/${slug}/track`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          eventType: "negative_feedback",
                          merchantId,
                          rating,
                        }),
                      }).catch(() => {});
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
                  <p className="text-gray-400 text-sm mt-1">
                    The team will look into this and reach out.
                  </p>
                </div>
              )}
            </motion.div>
          )}

          {/* ── COPY ── */}
          {step === "copy" && (
            <motion.div key="copy" {...slide} className="flex flex-col gap-5 mt-4">
              <BackButton onClick={() => setStep("drafts")} />
              <div className="text-center">
                <h2 className="text-xl font-bold">Post to Google</h2>
                <p className="text-gray-400 mt-1 text-sm">
                  Copy your review, then tap Open Google to paste it.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-gray-800 border border-gray-700">
                <p className="text-sm text-gray-200 leading-relaxed">{chosenDraft}</p>
              </div>

              <button
                onClick={handleCopy}
                className="w-full py-4 rounded-2xl font-semibold text-white text-base flex items-center justify-center gap-2 transition-all active:scale-95"
                style={{ background: copied ? "#16A34A" : primary }}
              >
                {copied ? (
                  <>
                    <Check size={18} />
                    Copied to clipboard
                  </>
                ) : (
                  <>
                    <Copy size={18} />
                    Copy review
                  </>
                )}
              </button>

              {config.reviewUrl && (
                <>
                  <button
                    onClick={handleOpenGoogle}
                    className="w-full py-4 rounded-2xl font-semibold text-sm text-gray-300 border border-gray-700 flex items-center justify-center gap-2 transition-all hover:border-gray-500 active:scale-95"
                  >
                    <ExternalLink size={16} />
                    Open Google Maps →
                  </button>
                  <p className="text-center text-xs text-gray-500">
                    Once Google opens, tap the review box and hit <strong className="text-gray-400">Paste</strong>
                  </p>
                </>
              )}
            </motion.div>
          )}

          {/* ── DONE ── */}
          {step === "done" && (
            <motion.div
              key="done"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.35, ease: "easeOut" }}
              className="flex flex-col items-center gap-6 mt-10 text-center"
            >
              <div
                className="w-20 h-20 rounded-full flex items-center justify-center shadow-xl"
                style={{ background: primary }}
              >
                <Check size={36} className="text-white" strokeWidth={3} />
              </div>
              <div>
                <h2 className="text-2xl font-bold">Thank you!</h2>
                <p className="text-gray-400 mt-2 text-sm leading-relaxed">
                  Your review helps {displayName} grow and helps others discover a great place.
                </p>
              </div>
              <div className="flex gap-1 mt-2">
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star
                    key={s}
                    size={28}
                    fill={s <= rating ? "#FBBF24" : "#374151"}
                    stroke="none"
                  />
                ))}
              </div>
              {config.reviewUrl && (
                <a
                  href={config.reviewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-gray-500 underline underline-offset-4"
                >
                  Open Google review page
                </a>
              )}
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
