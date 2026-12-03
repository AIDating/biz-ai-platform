type Labels = {
  socials: string;
  database: string;
  assistant: string;
  flow: string;
  widget: string;
};

const PLATFORMS = [
  { name: "Facebook", icon: FacebookIcon },
  { name: "Instagram", icon: InstagramIcon },
  { name: "TikTok", icon: TikTokIcon },
  { name: "YouTube", icon: YouTubeIcon },
  { name: "Google Ads", icon: GoogleAdsIcon },
] as const;

export function NetworkHero({ labels }: { labels: Labels }) {
  return (
    <div className="network-hero relative isolate overflow-hidden border border-[#ececec] bg-[linear-gradient(165deg,#fff_0%,#fff_45%,#fff5f4_100%)] px-4 py-8 sm:px-6 sm:py-10">
      <div className="network-grid pointer-events-none absolute inset-0 opacity-40" aria-hidden />

      <p className="relative z-10 text-center text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
        {labels.flow}
      </p>

      <div className="relative z-10 mt-8">
        <p className="text-center text-[10px] font-medium tracking-[0.16em] text-muted-foreground uppercase">
          {labels.socials}
        </p>
        <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {PLATFORMS.map((platform) => {
            const Icon = platform.icon;
            return (
              <li key={platform.name}>
                <ChannelPill name={platform.name}>
                  <Icon className="h-3.5 w-3.5" />
                </ChannelPill>
              </li>
            );
          })}
          <li>
            <ChannelPill name={labels.widget}>
              <WebsiteIcon className="h-3.5 w-3.5" />
            </ChannelPill>
          </li>
        </ul>
      </div>

      <div className="relative z-10 mt-5 flex justify-center text-[#E10600]" aria-hidden>
        <FlowArrow className="rotate-90" />
      </div>

      <div className="relative z-10 mt-1 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <div className="flex flex-col items-center gap-3">
          <p className="text-center text-[10px] font-medium tracking-[0.16em] text-muted-foreground uppercase">
            {labels.database}
          </p>
          <div className="network-node network-node-core flex h-16 w-16 items-center justify-center border border-[#E10600]/30 bg-white">
            <DatabaseIcon className="h-8 w-8 text-[#E10600]" />
          </div>
        </div>

        <FlowArrow />

        <div className="flex flex-col items-center gap-3">
          <p className="text-center text-[10px] font-medium tracking-[0.16em] text-muted-foreground uppercase">
            {labels.assistant}
          </p>
          <div className="network-node network-node-assistant relative flex h-16 w-16 items-center justify-center border border-[#111] bg-[#111] text-white">
            <AssistantIcon className="h-8 w-8" />
            <span className="network-pulse absolute inset-0 border border-[#E10600]" aria-hidden />
          </div>
        </div>
      </div>
    </div>
  );
}

function ChannelPill({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <span className="flex h-full items-center gap-2 border border-[#ececec] bg-white px-2.5 py-2 text-[12px] font-medium leading-none text-[#111]">
      <span className="text-[#111]" aria-hidden>
        {children}
      </span>
      {name}
    </span>
  );
}

function FlowArrow({ className = "" }: { className?: string }) {
  return (
    <div className={`network-arrow flex items-center justify-center text-[#E10600] ${className}`} aria-hidden>
      <svg viewBox="0 0 48 16" className="h-4 w-12">
        <path d="M0 8h40M34 2l10 6-10 6" fill="none" stroke="currentColor" strokeWidth="2" />
      </svg>
    </div>
  );
}

function DatabaseIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden>
      <ellipse cx="12" cy="5" rx="8" ry="3" stroke="currentColor" strokeWidth="1.6" />
      <path d="M4 5v6c0 1.7 3.6 3 8 3s8-1.3 8-3V5" stroke="currentColor" strokeWidth="1.6" />
      <path d="M4 11v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

function AssistantIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden>
      <path
        d="M5 6.5A3.5 3.5 0 0 1 8.5 3h7A3.5 3.5 0 0 1 19 6.5v6A3.5 3.5 0 0 1 15.5 16H11l-4 4v-4H8.5A3.5 3.5 0 0 1 5 12.5v-6z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <circle cx="9.2" cy="9.2" r="1" fill="currentColor" />
      <circle cx="12" cy="9.2" r="1" fill="currentColor" />
      <circle cx="14.8" cy="9.2" r="1" fill="currentColor" />
    </svg>
  );
}

function WebsiteIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden>
      <rect x="3" y="4" width="18" height="14" rx="1.5" stroke="currentColor" strokeWidth="1.8" />
      <path d="M3 8h18" stroke="currentColor" strokeWidth="1.8" />
      <path d="M8 12.5h6M8 15.5h3.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function TikTokIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M19.6 8.3a6.8 6.8 0 0 1-4-1.3v7.2a5.9 5.9 0 1 1-5.1-5.8v3a2.9 2.9 0 1 0 2.1 2.8V2.5h3a3.9 3.9 0 0 0 4 3.8v2z" />
    </svg>
  );
}

function FacebookIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M14 9h3V6h-3c-2.2 0-4 1.8-4 4v2H8v3h2v7h3v-7h2.6l.4-3H13v-2c0-.6.4-1 1-1z" />
    </svg>
  );
}

function InstagramIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M12 7.2A4.8 4.8 0 1 0 12 16.8 4.8 4.8 0 0 0 12 7.2zm0 7.9a3.1 3.1 0 1 1 0-6.2 3.1 3.1 0 0 1 0 6.2z" />
      <circle cx="17.5" cy="6.6" r="1.1" />
      <path d="M16.7 3H7.3A4.3 4.3 0 0 0 3 7.3v9.4A4.3 4.3 0 0 0 7.3 21h9.4a4.3 4.3 0 0 0 4.3-4.3V7.3A4.3 4.3 0 0 0 16.7 3zm2.6 13.7a2.6 2.6 0 0 1-2.6 2.6H7.3a2.6 2.6 0 0 1-2.6-2.6V7.3A2.6 2.6 0 0 1 7.3 4.7h9.4a2.6 2.6 0 0 1 2.6 2.6v9.4z" />
    </svg>
  );
}

function YouTubeIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M22.5 7.2a2.8 2.8 0 0 0-2-2C18.8 4.8 12 4.8 12 4.8s-6.8 0-8.5.4a2.8 2.8 0 0 0-2 2C1.1 8.9 1.1 12 1.1 12s0 3.1.4 4.8a2.8 2.8 0 0 0 2 2c1.7.4 8.5.4 8.5.4s6.8 0 8.5-.4a2.8 2.8 0 0 0 2-2c.4-1.7.4-4.8.4-4.8s0-3.1-.4-4.8zM9.8 15.5v-7l6.3 3.5-6.3 3.5z" />
    </svg>
  );
}

function GoogleAdsIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M4.8 19.2 11.2 5.4l3 6-4.6 7.8H4.8z" />
      <path d="M12.8 5.4 19.6 19.2h-4.2L11.3 9.4l1.5-4z" opacity="0.45" />
      <circle cx="7" cy="17.6" r="2.7" />
    </svg>
  );
}
