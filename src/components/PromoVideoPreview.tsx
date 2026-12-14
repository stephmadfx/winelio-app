"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

const isMobile = () => typeof window !== "undefined" && window.innerWidth <= 768;

const VIDEO_URL_DESKTOP = "https://pub-e56c979d6a904d1ea7337ebd66a974a5.r2.dev/winelio/promo-explainer.mp4";
const VIDEO_URL_MOBILE = "https://pub-e56c979d6a904d1ea7337ebd66a974a5.r2.dev/winelio/promo-explainer-mobile.mp4";
const VIDEO_THUMB = "https://pub-e56c979d6a904d1ea7337ebd66a974a5.r2.dev/winelio/promo-explainer-thumb.webp";

function isNativeShareAbort(err: unknown) {
  if (!(err instanceof Error)) return false;
  const domException = err as DOMException;
  return (
    err.name === "AbortError" ||
    domException.code === 20 ||
    err.message.includes("cancellation of share") ||
    err.message.includes("Share canceled")
  );
}

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const el = document.createElement("textarea");
      el.value = text;
      el.style.cssText = "position:fixed;opacity:0";
      document.body.appendChild(el);
      el.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(el);
      return ok;
    } catch {
      return false;
    }
  }
}

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M12.04 2c-5.52 0-10 4.48-10 10 0 1.83.49 3.55 1.35 5.03L2 22l5.13-1.35c1.43.78 3.06 1.23 4.91 1.23 5.52 0 10-4.48 10-10s-4.48-10-10-10zm5.82 14.15c-.24.68-1.4 1.29-1.95 1.34-.52.05-1.18.07-3.83-.99-3.39-1.35-5.57-4.79-5.74-5.01-.17-.23-1.38-1.84-1.38-3.51 0-1.67.87-2.49 1.18-2.83.31-.34.68-.42.91-.42.23 0 .46 0 .66.01.21.01.49-.08.77.59.29.69.99 2.41 1.07 2.59.09.18.15.39.03.62-.12.24-.18.39-.36.6-.18.21-.38.47-.54.63-.18.18-.37.38-.16.74.21.36.93 1.54 2 2.49 1.38 1.23 2.54 1.62 2.9 1.8.36.18.57.15.78-.09.21-.24.9-1.05 1.14-1.41.24-.36.48-.3.8-.18.33.12 2.07.98 2.42 1.16.36.18.6.27.69.42.09.16.09.91-.15 1.59z" />
    </svg>
  );
}

function LinkedInIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
    </svg>
  );
}

function FacebookIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M22 12c0-5.52-4.48-10-10-10S2 6.48 2 12c0 4.84 3.44 8.87 8 9.8V15H7v-3h3V9.5C10 6.57 11.75 5 14.36 5c1.25 0 2.56.22 2.56.22v2.81h-1.44c-1.45 0-1.9.9-1.9 1.83V12h3.16l-.51 3H13.6v6.8c4.56-.93 8-4.96 8-9.8z" />
    </svg>
  );
}

function XTwitterIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

type Props = {
  sponsorCode?: string;
  className?: string;
};

/**
 * Bloc de la vidéo de présentation Winelio sur la page Réseau :
 * - Affiche une vignette smartphone avec lecture vidéo en plein écran
 * - Permet de partager la vidéo sur les réseaux sociaux avec le texte d'accompagnement
 *   et le lien de parrainage personnalisé de l'utilisateur.
 */
export function PromoVideoPreview({ sponsorCode, className }: Props) {
  const [playerOpen, setPlayerOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [copyStatus, setCopyStatus] = useState<"idle" | "message" | "link" | "error">("idle");
  const [hasNativeShare, setHasNativeShare] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    setMounted(true);
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      setHasNativeShare(true);
    }
  }, []);

  const origin = typeof window !== "undefined" ? window.location.origin : "https://winelio.app";
  const code = (sponsorCode || "").trim().toUpperCase();
  const referralUrl = code ? `${origin}/?ref=${encodeURIComponent(code)}` : origin;

  const shareMessage = `🎬 Découvrez Winelio en vidéo : la plateforme qui vous rémunère quand vous recommandez des professionnels de confiance !

👉 Regardez la vidéo et activez vos gains avec mon lien d'invitation :
${referralUrl}${code ? `\n\n(Code d’invitation : ${code})` : ""}`;

  const whatsappUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(shareMessage)}`;
  const linkedinUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(referralUrl)}`;
  const facebookUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(referralUrl)}`;
  const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(
    "🎬 Découvrez Winelio en vidéo : recommandez des professionnels de confiance et touchez des commissions !"
  )}&url=${encodeURIComponent(referralUrl)}`;

  const handleCopy = async (kind: "message" | "link") => {
    const textToCopy = kind === "message" ? shareMessage : referralUrl;
    const ok = await copyText(textToCopy);
    if (ok) {
      setCopyStatus(kind);
      setTimeout(() => setCopyStatus("idle"), 2500);
    } else {
      setCopyStatus("error");
      setTimeout(() => setCopyStatus("idle"), 2500);
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: "Découvrez Winelio en vidéo",
          text: shareMessage,
          url: referralUrl,
        });
      } catch (err) {
        if (isNativeShareAbort(err)) return;
        await handleCopy("message");
      }
    }
  };

  const handleShareFromPlayer = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (videoRef.current && !videoRef.current.paused) {
      videoRef.current.pause();
    }
    // Sur mobile, lancer le partage natif immédiatement si disponible
    if (isMobile() && navigator.share) {
      try {
        await navigator.share({
          title: "Découvrez Winelio en vidéo",
          text: shareMessage,
          url: referralUrl,
        });
        return;
      } catch (err) {
        if (isNativeShareAbort(err)) return;
      }
    }
    // Sinon basculer vers la modale de partage
    setPlayerOpen(false);
    setShareOpen(true);
  };

  // Lock body scroll + autoplay lors de l'ouverture du lecteur plein écran
  useEffect(() => {
    if (!playerOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPlayerOpen(false);
    };
    window.addEventListener("keydown", onKey);

    const v = videoRef.current;
    if (v) {
      v.muted = false;
      v.play().catch(() => {
        v.muted = true;
        v.play().catch(() => {});
      });
    }

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [playerOpen]);

  return (
    <>
      {/* Carte présentation vidéo + actions */}
      <div
        className={`bg-winelio-light/50 border border-gray-100 rounded-xl p-4 flex flex-col justify-between gap-3 h-full ${
          className || ""
        }`}
      >
        <div>
          <h4 className="text-xs font-bold text-winelio-orange uppercase tracking-wider mb-1">
            Vidéo de présentation
          </h4>
          <p className="text-xs text-winelio-gray">
            Présentez le concept en 30 secondes et partagez votre lien de parrainage.
          </p>
        </div>

        {/* Aperçu smartphone 9/16 cliquable */}
        <div className="py-1 flex justify-center">
          <button
            type="button"
            onClick={() => setPlayerOpen(true)}
            aria-label="Regarder la vidéo de présentation"
            className="group relative h-36 w-24 sm:h-40 sm:w-28 shrink-0 overflow-hidden rounded-xl border-2 border-winelio-orange/40 bg-winelio-dark shadow-md transition hover:border-winelio-orange hover:shadow-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-winelio-orange cursor-pointer"
          >
            <img
              src={VIDEO_THUMB}
              alt="Aperçu vidéo Winelio"
              className="absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-105"
              loading="lazy"
            />
            <span className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-gradient-to-t from-black/75 via-black/25 to-black/35 transition group-hover:from-black/50">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/95 text-winelio-orange shadow-lg ring-2 ring-white/50 transition group-hover:scale-110">
                <svg className="size-4 ml-0.5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                  <path d="M6 4l10 6-10 6V4z" />
                </svg>
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-white drop-shadow-md">
                Pitch 32s
              </span>
            </span>
            <span className="absolute top-1.5 right-1.5 rounded-md bg-black/60 px-1 py-0.2 text-[8px] font-bold text-white uppercase backdrop-blur-xs">
              HD
            </span>
          </button>
        </div>

        {/* Boutons d'action */}
        <div className="grid grid-cols-1 gap-2">
          <button
            type="button"
            onClick={() => setPlayerOpen(true)}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg border-2 border-winelio-orange text-winelio-orange hover:bg-winelio-orange hover:text-white px-3 py-2 text-xs font-bold transition cursor-pointer"
          >
            <svg className="size-3.5 shrink-0" viewBox="0 0 20 20" fill="currentColor">
              <path d="M6 4l10 6-10 6V4z" />
            </svg>
            Regarder la vidéo
          </button>

          <button
            type="button"
            onClick={() => setShareOpen(true)}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-winelio-orange to-winelio-amber px-3 py-2.5 text-xs font-bold text-white shadow-sm transition hover:opacity-90 active:scale-[0.98] cursor-pointer"
          >
            <svg className="size-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
            </svg>
            Partager la vidéo
          </button>
        </div>
      </div>

      {/* Modale Lecteur Vidéo Plein Écran */}
      {mounted && playerOpen && createPortal(
        <div
          className="fixed inset-0 flex items-center justify-center bg-black/90 backdrop-blur-sm p-2 sm:p-4"
          style={{ zIndex: 2147483647 }}
          onClick={() => setPlayerOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Vidéo de présentation Winelio"
        >
          {/* Bouton fermer */}
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); setPlayerOpen(false); }}
            aria-label="Fermer la vidéo"
            className="absolute top-4 right-4 flex h-12 w-12 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-md transition hover:bg-white/30 cursor-pointer"
            style={{ zIndex: 2147483647 }}
          >
            <svg className="size-6" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
          </button>

          {/* Bouton partager la vidéo (ouvre le partage avec le lien de parrainage) */}
          <button
            type="button"
            onClick={handleShareFromPlayer}
            aria-label="Partager la vidéo"
            className="absolute top-4 left-4 flex items-center gap-2 px-3 h-12 rounded-full bg-white/15 text-white text-sm font-semibold backdrop-blur-md transition hover:bg-white/30 cursor-pointer"
            style={{ zIndex: 2147483647 }}
          >
            <svg className="size-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
            </svg>
            Partager
          </button>

          <video
            ref={videoRef}
            controls
            playsInline
            className="block h-[90dvh] max-h-[90dvh] w-auto max-w-[90vw] rounded-2xl shadow-2xl"
            style={{ aspectRatio: "9/16" }}
            onClick={(e) => e.stopPropagation()}
          >
            <source media="(max-width: 768px)" src={VIDEO_URL_MOBILE} type="video/mp4" />
            <source src={VIDEO_URL_DESKTOP} type="video/mp4" />
          </video>
        </div>,
        document.body
      )}

      {/* Modale Partager la Vidéo sur les Réseaux */}
      <Dialog open={shareOpen} onOpenChange={setShareOpen}>
        <DialogContent className="p-0 max-h-[92dvh] overflow-y-auto rounded-2xl flex flex-col sm:max-w-md">
          {/* Header Gradient */}
          <div className="bg-gradient-to-r from-winelio-orange to-winelio-amber px-6 pt-6 pb-5 text-white">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/20 backdrop-blur-sm text-2xl">
                🎬
              </span>
              <div>
                <DialogHeader>
                  <DialogTitle className="text-white text-base sm:text-lg font-bold leading-tight">
                    Partager la vidéo de présentation
                  </DialogTitle>
                  <DialogDescription className="text-white/85 text-xs mt-0.5">
                    Diffusez la vidéo avec votre lien de parrainage inclus
                  </DialogDescription>
                </DialogHeader>
              </div>
            </div>
          </div>

          <div className="p-5 flex flex-col gap-4">
            {/* Aperçu vidéo + code parrain */}
            <div className="flex items-center gap-3 rounded-xl border border-orange-100 bg-orange-50/70 p-3">
              <div className="relative h-14 w-9 shrink-0 overflow-hidden rounded-lg border border-winelio-orange/40 bg-black shadow-xs">
                <img
                  src={VIDEO_THUMB}
                  alt="Miniature"
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                  <svg className="size-3.5 text-white" viewBox="0 0 20 20" fill="currentColor">
                    <path d="M6 4l10 6-10 6V4z" />
                  </svg>
                </div>
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-winelio-dark">Vidéo officielle Winelio (32s)</p>
                <p className="text-[11px] text-winelio-gray mt-0.5">
                  Votre code parrain est inclus :{" "}
                  <span className="font-extrabold text-winelio-orange tracking-wider">
                    {code || "NON DÉFINI"}
                  </span>
                </p>
              </div>
            </div>

            {/* Réseaux sociaux : boutons rapides 1 clic */}
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-winelio-dark mb-2 block">
                Partage rapide sur les réseaux
              </label>
              <div className="grid grid-cols-2 gap-2">
                {/* WhatsApp */}
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#25D366] px-3 py-2.5 text-xs font-bold text-white shadow-xs transition hover:brightness-95 active:scale-[0.98]"
                >
                  <WhatsAppIcon className="size-4 shrink-0" />
                  WhatsApp
                </a>

                {/* LinkedIn */}
                <a
                  href={linkedinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0A66C2] px-3 py-2.5 text-xs font-bold text-white shadow-xs transition hover:brightness-95 active:scale-[0.98]"
                >
                  <LinkedInIcon className="size-4 shrink-0" />
                  LinkedIn
                </a>

                {/* Facebook */}
                <a
                  href={facebookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1877F2] px-3 py-2.5 text-xs font-bold text-white shadow-xs transition hover:brightness-95 active:scale-[0.98]"
                >
                  <FacebookIcon className="size-4 shrink-0" />
                  Facebook
                </a>

                {/* X / Twitter */}
                <a
                  href={twitterUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-black px-3 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-neutral-800 active:scale-[0.98]"
                >
                  <XTwitterIcon className="size-4 shrink-0" />
                  X (Twitter)
                </a>
              </div>
            </div>

            {/* Partage natif mobile si supporté */}
            {hasNativeShare && (
              <button
                type="button"
                onClick={handleNativeShare}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border-2 border-winelio-orange text-winelio-orange hover:bg-winelio-orange hover:text-white px-3 py-2.5 text-xs font-bold transition cursor-pointer"
              >
                <svg className="size-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
                </svg>
                Partager via d&apos;autres applications…
              </button>
            )}

            {/* Lien seul avec copie rapide */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 flex items-center justify-between gap-2 min-w-0">
              <span className="text-xs text-slate-500 truncate min-w-0 select-all">{referralUrl}</span>
              <button
                type="button"
                onClick={() => handleCopy("link")}
                className="shrink-0 text-winelio-orange hover:text-winelio-amber transition-colors font-semibold text-xs flex items-center gap-1 cursor-pointer"
              >
                {copyStatus === "link" ? (
                  <>
                    <svg className="size-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                    <span>Copié</span>
                  </>
                ) : (
                  <>
                    <svg className="size-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                    </svg>
                    <span>Copier</span>
                  </>
                )}
              </button>
            </div>

            {/* Texte d'accompagnement */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="promo-share-text" className="text-xs font-bold uppercase tracking-wider text-winelio-dark">
                  Texte d&apos;accompagnement
                </label>
                <span className="text-[11px] text-winelio-gray">Prêt à envoyer</span>
              </div>
              <textarea
                id="promo-share-text"
                readOnly
                value={shareMessage}
                rows={4}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs text-winelio-dark focus:outline-none select-all"
              />
              <button
                type="button"
                onClick={() => handleCopy("message")}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-winelio-orange to-winelio-amber py-2.5 text-xs font-bold text-white shadow-xs transition hover:opacity-90 active:scale-[0.98] cursor-pointer"
              >
                {copyStatus === "message" ? (
                  <>
                    <svg className="size-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                    Message copié !
                  </>
                ) : (
                  <>
                    <svg className="size-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                    </svg>
                    Copier le message complet
                  </>
                )}
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}