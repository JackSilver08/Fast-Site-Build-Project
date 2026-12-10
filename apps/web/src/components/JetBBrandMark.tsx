import { useId } from "react";

interface JetBBrandMarkProps {
  compact?: boolean;
  className?: string;
  theme?: "winter" | "sakura";
}

/**
 * Free-standing 2-facet origami jet / wing mark matching the JetB Studio identity:
 * Winter: sunlit ice-cyan (#2DBDF1 -> #35B1F9) + royal-indigo (#3C66EE -> #605EE5).
 * Sakura: petal-rose (#FF7EB3 -> #D6337C) + deep berry-plum (#8E1F54 -> #C93674).
 */
export function JetBBrandMark({
  compact = false,
  className = "",
  theme = "winter",
}: JetBBrandMarkProps) {
  const uid = useId();
  const topGradId = `${uid}-wing-top`;
  const bottomGradId = `${uid}-wing-bottom`;
  const isSakura = theme === "sakura";

  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`.trim()}>
      <svg
        viewBox="0 0 36 28"
        fill="none"
        aria-hidden="true"
        className={`h-7 w-9 shrink-0 transition-[filter] duration-500 ${
          isSakura
            ? "drop-shadow-[0_4px_12px_rgba(184,41,98,0.28)]"
            : "drop-shadow-[0_4px_12px_rgba(45,189,241,0.35)]"
        }`}
      >
        <defs>
          <linearGradient id={topGradId} x1="10" y1="2" x2="31" y2="17" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={isSakura ? "#FF82B8" : "#3FBCFE"} />
            <stop offset="55%" stopColor={isSakura ? "#EE4B94" : "#2DBDF1"} />
            <stop offset="100%" stopColor={isSakura ? "#D6337C" : "#35B1F9"} />
          </linearGradient>
          <linearGradient id={bottomGradId} x1="3" y1="26" x2="29" y2="14" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={isSakura ? "#8F1E53" : "#605EE5"} />
            <stop offset="55%" stopColor={isSakura ? "#B82962" : "#3C66EE"} />
            <stop offset="100%" stopColor={isSakura ? "#CE3A76" : "#2E74F6"} />
          </linearGradient>
        </defs>
        {/* Lower shaded facet sweeping toward bottom-left */}
        <path
          d="M2.5 25.5L14.2 14.3L31.4 15.8C32.2 15.9 32.4 17 31.6 17.4L4.4 26.8C3.2 27.2 1.8 26.3 2.5 25.5Z"
          fill={`url(#${bottomGradId})`}
        />
        {/* Upper sunlit wing crest */}
        <path
          d="M9.6 14.3L22.3 2.2C23.1 1.4 24.4 1.6 24.9 2.6L32.1 15.1C32.5 15.8 31.9 16.6 31.1 16.5L10.3 15.5C9.4 15.4 9 14.8 9.6 14.3Z"
          fill={`url(#${topGradId})`}
        />
      </svg>

      <span className="flex items-baseline gap-1.5 leading-none">
        <span
          className={`text-[17px] font-bold tracking-tight transition-colors duration-500 ${
            isSakura ? "text-[#341D35]" : "text-[#F6FAFF]"
          }`}
        >
          JetB
        </span>
        {!compact && (
          <span
            className={`text-[16px] font-light tracking-tight transition-colors duration-500 ${
              isSakura ? "text-[#6F566D]" : "text-[#D7DFEA]"
            }`}
          >
            Studio
          </span>
        )}
      </span>
    </span>
  );
}
