import type { ReactNode } from "react";

export type GenieMood = "happy" | "wink" | "sleepy" | "excited";
export type GenieProp = "spoon" | "list" | "heart" | "calendar" | "none";

const OUTLINE = "#69585f";
const BODY = "#b8d8ba";
const BODY_SHADE = "#9cc6a0";
const BAND = "#fcddbc";
const CHEEK = "#ef959d";

function sparkle(x: number, y: number, r: number) {
  return `M${x} ${y - r} Q${x} ${y} ${x + r} ${y} Q${x} ${y} ${x} ${y + r} Q${x} ${y} ${x - r} ${y} Q${x} ${y} ${x} ${y - r} Z`;
}

function Eyes({ mood }: { mood: GenieMood }) {
  const stroke = { stroke: OUTLINE, strokeWidth: 3, strokeLinecap: "round" as const, fill: "none" };
  if (mood === "sleepy") {
    return (
      <>
        <path d="M44 61 Q49 65 54 61" {...stroke} />
        <path d="M66 61 Q71 65 76 61" {...stroke} />
      </>
    );
  }
  if (mood === "excited") {
    return (
      <>
        <path d="M44 63 Q49 56 54 63" {...stroke} />
        <path d="M66 63 Q71 56 76 63" {...stroke} />
      </>
    );
  }
  return (
    <>
      <ellipse cx="49" cy="61" rx="3.6" ry="4.6" fill={OUTLINE} />
      <circle cx="50.3" cy="59.2" r="1.3" fill="#fff" />
      {mood === "wink" ? (
        <path d="M66 62 Q71 57 76 62" {...stroke} />
      ) : (
        <>
          <ellipse cx="71" cy="61" rx="3.6" ry="4.6" fill={OUTLINE} />
          <circle cx="72.3" cy="59.2" r="1.3" fill="#fff" />
        </>
      )}
    </>
  );
}

function Mouth({ mood }: { mood: GenieMood }) {
  if (mood === "excited") {
    return (
      <g>
        <path d="M53 69 Q60 80 67 69 Z" fill={OUTLINE} stroke={OUTLINE} strokeWidth="2" strokeLinejoin="round" />
        <path d="M56 74 Q60 77 64 74 Q60 72 56 74 Z" fill={CHEEK} />
      </g>
    );
  }
  if (mood === "sleepy") {
    return <ellipse cx="60" cy="72" rx="2.6" ry="2" fill={OUTLINE} />;
  }
  return <path d="M54 70 Q60 76 66 70" stroke={OUTLINE} strokeWidth="3" strokeLinecap="round" fill="none" />;
}

function Accessory({ prop }: { prop: GenieProp }) {
  const line = { stroke: OUTLINE, strokeWidth: 2.5, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  switch (prop) {
    case "spoon":
      return (
        <g>
          <path d="M95 72 L106 42" {...line} strokeWidth={4} />
          <path d="M95 72 L106 42" stroke="#e8b98a" strokeWidth={2} strokeLinecap="round" />
          <ellipse cx="108" cy="36" rx="6" ry="8.5" transform="rotate(20 108 36)" fill="#e8b98a" {...line} />
        </g>
      );
    case "list":
      return (
        <g transform="rotate(10 100 60)">
          <rect x="90" y="44" width="22" height="28" rx="3" fill="#fff" {...line} />
          <path d="M95 52 H107 M95 58 H107 M95 64 H103" {...line} strokeWidth={2} />
        </g>
      );
    case "calendar":
      return (
        <g transform="rotate(8 100 58)">
          <rect x="88" y="44" width="26" height="26" rx="4" fill="#fff" {...line} />
          <path d="M88 52 H114" {...line} />
          <rect x="88" y="44" width="26" height="8" rx="3" fill={CHEEK} {...line} />
          <path d="M94 41 V47 M108 41 V47" {...line} />
          <circle cx="101" cy="61" r="3.5" fill={BODY} {...line} strokeWidth={2} />
        </g>
      );
    case "heart":
      return (
        <path
          d="M101 30 C 101 24, 92 24, 92 31 C 92 37, 101 41, 101 44 C 101 41, 110 37, 110 31 C 110 24, 101 24, 101 30 Z"
          fill={CHEEK}
          {...line}
          className="genie-twinkle"
        />
      );
    default:
      return null;
  }
}

/** Recipe Genie's mascot: a plump little celadon genie with a lamp-smoke tail. */
export function Genie({
  mood = "happy",
  prop = "none",
  className = "h-16 w-16",
  float = false,
  title,
}: {
  mood?: GenieMood;
  prop?: GenieProp;
  className?: string;
  float?: boolean;
  title?: string;
}) {
  const holding = prop === "spoon" || prop === "list" || prop === "calendar";
  return (
    <svg
      viewBox="0 0 120 120"
      className={`${className} ${float ? "genie-float" : ""} shrink-0 overflow-visible`}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      {/* smoke tail */}
      <path
        d="M42 76 Q40 100 60 106 Q80 110 84 96 Q76 102 68 98 Q60 94 74 82 Z"
        fill={BODY_SHADE}
        stroke={OUTLINE}
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path d="M70 104 Q82 106 84 96" stroke={OUTLINE} strokeWidth="3" fill="none" strokeLinecap="round" />

      {/* topknot */}
      <path
        d="M54 32 C 50 20, 60 14, 66 8 C 64 16, 72 20, 66 32 Z"
        fill={BODY_SHADE}
        stroke={OUTLINE}
        strokeWidth="3"
        strokeLinejoin="round"
      />

      {/* arms */}
      <ellipse cx="27" cy="68" rx="7" ry="6" fill={BODY} stroke={OUTLINE} strokeWidth="3" />
      {mood === "excited" && !holding ? (
        <ellipse cx="94" cy="44" rx="7" ry="6" fill={BODY} stroke={OUTLINE} strokeWidth="3" transform="rotate(-30 94 44)" />
      ) : (
        <ellipse cx="93" cy="68" rx="7" ry="6" fill={BODY} stroke={OUTLINE} strokeWidth="3" />
      )}

      {/* body */}
      <ellipse cx="60" cy="60" rx="32" ry="30" fill={BODY} stroke={OUTLINE} strokeWidth="3" />
      <ellipse cx="48" cy="46" rx="9" ry="5" fill="#fff" opacity="0.45" transform="rotate(-20 48 46)" />

      {/* headband + gem */}
      <path
        d="M30 50 Q60 28 90 50 L89 43 Q60 22 31 43 Z"
        fill={BAND}
        stroke={OUTLINE}
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path d="M60 28 L65 35 L60 42 L55 35 Z" fill={CHEEK} stroke={OUTLINE} strokeWidth="2.5" strokeLinejoin="round" />

      {/* face */}
      <ellipse cx="41" cy="69" rx="5.5" ry="3.2" fill={CHEEK} opacity="0.8" />
      <ellipse cx="79" cy="69" rx="5.5" ry="3.2" fill={CHEEK} opacity="0.8" />
      <Eyes mood={mood} />
      <Mouth mood={mood} />

      {mood === "sleepy" && (
        <g fill={OUTLINE} fontFamily="var(--font-fredoka), sans-serif" fontWeight="600">
          <text x="92" y="30" fontSize="14">z</text>
          <text x="102" y="20" fontSize="10">z</text>
        </g>
      )}

      {(mood === "excited" || mood === "wink") && (
        <g fill={BAND} stroke={OUTLINE} strokeWidth="2" strokeLinejoin="round">
          <path d={sparkle(14, 34, 7)} className="genie-twinkle" />
          <path d={sparkle(104, 18, 6)} className="genie-twinkle" style={{ animationDelay: "0.8s" }} />
          <path d={sparkle(20, 96, 4.5)} className="genie-twinkle" style={{ animationDelay: "1.4s" }} />
        </g>
      )}

      <Accessory prop={prop} />
    </svg>
  );
}

/** The genie with a little speech bubble beside it. */
export function GenieSays({
  children,
  mood = "happy",
  prop = "none",
  size = "h-16 w-16",
  className = "",
}: {
  children: ReactNode;
  mood?: GenieMood;
  prop?: GenieProp;
  size?: string;
  className?: string;
}) {
  return (
    <div className={`flex items-end gap-3 ${className}`}>
      <Genie mood={mood} prop={prop} className={size} float />
      <div className="relative mb-3 rounded-2xl rounded-bl-md border-2 border-line bg-surface px-4 py-2.5 text-sm font-semibold text-ink">
        {children}
      </div>
    </div>
  );
}

/** Friendly empty state with a sleepy (or other) genie. */
export function GenieEmpty({
  title,
  children,
  mood = "sleepy",
  prop = "none",
  action,
}: {
  title: string;
  children?: ReactNode;
  mood?: GenieMood;
  prop?: GenieProp;
  action?: ReactNode;
}) {
  return (
    <div className="card flex flex-col items-center px-6 py-10 text-center">
      <Genie mood={mood} prop={prop} className="h-24 w-24" float />
      <p className="mt-3 font-display text-lg font-semibold">{title}</p>
      {children && <p className="mt-1 max-w-sm text-sm text-muted">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
