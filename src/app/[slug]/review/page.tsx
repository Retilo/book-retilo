import type { Metadata } from "next";
import { Suspense } from "react";
import { ReviewFlowClient } from "./review-flow-client";

const API_SERVER =
  process.env.LOCAL_API_PROXY || process.env.NEXT_PUBLIC_API_URL || "https://api.retilo.io";
const API_BROWSER = process.env.LOCAL_API_PROXY
  ? ""
  : process.env.NEXT_PUBLIC_API_URL || "https://api.retilo.io";

interface Props {
  params: Promise<{ slug: string }>;
}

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

async function getConfig(slug: string): Promise<ReviewConfig | null> {
  try {
    const res = await fetch(`${API_SERVER}/v1/public/review/${slug}/config`, {
      next: { revalidate: 60 },
    });
    if (!res.ok) return null;
    const json = await res.json();
    return json.data as ReviewConfig;
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const cfg = await getConfig(slug);
  return {
    title: cfg ? `Rate your visit — ${cfg.displayName}` : "Leave a Review",
    description: cfg
      ? `Share your experience at ${cfg.displayName}. Takes 10 seconds.`
      : "Leave a Google review.",
  };
}

export default async function ReviewPage({ params }: Props) {
  const { slug } = await params;
  const config = await getConfig(slug);
  return (
    <Suspense>
      <ReviewFlowClient slug={slug} config={config} apiBase={API_BROWSER} />
    </Suspense>
  );
}
