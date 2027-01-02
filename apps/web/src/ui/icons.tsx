// Moved as-is from the test portal at 29c95fd, src/desktop/icons.tsx (WEB-1).
import type { ReactNode } from "react";

function Svg({ children, size = 18 }: { children: ReactNode; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export function Icon({ name, size = 18 }: { name: string; size?: number }) {
  switch (name) {
    case "overview":
      return (
        <Svg size={size}>
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </Svg>
      );
    case "registrations":
      return (
        <Svg size={size}>
          <rect x="6" y="4" width="12" height="16" rx="2" />
          <path d="M9 4.5V3h6v1.5" />
          <path d="M9 10h6M9 14h4" />
        </Svg>
      );
    case "seasons":
      return (
        <Svg size={size}>
          <path d="M12 3 4 7l8 4 8-4-8-4Z" />
          <path d="m4 12 8 4 8-4" />
          <path d="m4 17 8 4 8-4" />
        </Svg>
      );
    case "teams":
      return (
        <Svg size={size}>
          <circle cx="9" cy="8" r="3" />
          <path d="M3 19c.6-3 2.8-5 6-5s5.4 2 6 5" />
          <circle cx="17" cy="9" r="2.4" />
          <path d="M16 14.2c2.4.4 4.2 2 4.8 4.8" />
        </Svg>
      );
    case "coaches":
      return (
        <Svg size={size}>
          <path d="M12 3 4 7v6c0 5 3.5 7.5 8 9 4.5-1.5 8-4 8-9V7l-8-4Z" />
        </Svg>
      );
    case "schedules":
      return (
        <Svg size={size}>
          <rect x="4" y="5" width="16" height="15" rx="2" />
          <path d="M8 3v4M16 3v4M4 10h16" />
        </Svg>
      );
    case "announcements":
      return (
        <Svg size={size}>
          <path d="M4 10v4h3l7 4V6L7 10H4Z" />
          <path d="M18 9.5a4 4 0 0 1 0 5" />
        </Svg>
      );
    case "volunteers":
      return (
        <Svg size={size}>
          <path d="M12 20s-7-4.2-7-9.2A3.8 3.8 0 0 1 12 8a3.8 3.8 0 0 1 7 2.8C19 15.8 12 20 12 20Z" />
        </Svg>
      );
    case "finance":
      return (
        <Svg size={size}>
          <rect x="3" y="6" width="18" height="13" rx="2" />
          <path d="M3 10h18" />
          <path d="M7 15h4" />
        </Svg>
      );
    case "addons":
      return (
        <Svg size={size}>
          <path d="M12 3v4M12 17v4M3 12h4M17 12h4" />
          <rect x="8" y="8" width="8" height="8" rx="2" />
        </Svg>
      );
    case "settings":
      return (
        <Svg size={size}>
          <circle cx="12" cy="12" r="3" />
          <path d="M12 3v2M12 19v2M4.9 6.5l1.5 1.5M17.6 16l1.5 1.5M3 12h2M19 12h2M4.9 17.5 6.4 16M17.6 8l1.5-1.5" />
        </Svg>
      );
    case "roster":
      return (
        <Svg size={size}>
          <path d="M8 7h12M8 12h12M8 17h12" />
          <circle cx="4.5" cy="7" r="1" />
          <circle cx="4.5" cy="12" r="1" />
          <circle cx="4.5" cy="17" r="1" />
        </Svg>
      );
    case "chat":
      return (
        <Svg size={size}>
          <path d="M5 6h14v9H9l-4 3V6Z" />
        </Svg>
      );
    case "attendance":
      return (
        <Svg size={size}>
          <path d="M9 11.5 11 13.5 15.5 9" />
          <rect x="4" y="4" width="16" height="16" rx="3" />
        </Svg>
      );
    case "assistant":
      return (
        <Svg size={size}>
          <rect x="5" y="4" width="14" height="16" rx="2" />
          <path d="M9 9h6M9 13h4" />
        </Svg>
      );
    case "tools":
      return (
        <Svg size={size}>
          <path d="M14 7a4 4 0 0 0-5.5 5.5L4 17l3 3 4.5-4.5A4 4 0 0 0 17 10l-3-3Z" />
        </Svg>
      );
    case "athletes":
      return (
        <Svg size={size}>
          <circle cx="12" cy="8" r="3.2" />
          <path d="M5 19c.8-3.4 3.4-5.2 7-5.2s6.2 1.8 7 5.2" />
        </Svg>
      );
    case "family":
      return (
        <Svg size={size}>
          <circle cx="9" cy="8" r="2.6" />
          <circle cx="16" cy="9" r="2.2" />
          <path d="M4 19c.5-3 2.4-4.6 5-4.6s4.5 1.6 5 4.6" />
          <path d="M14.2 14.6c2 .3 3.6 1.6 4.2 4.4" />
        </Svg>
      );
    case "bell":
      return (
        <Svg size={size}>
          <path d="M6 9a6 6 0 1 1 12 0c0 7 3 7 3 9H3c0-2 3-2 3-9" />
          <path d="M10 20a2 2 0 0 0 4 0" />
        </Svg>
      );
    case "sun":
      return (
        <Svg size={size}>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 3v2M12 19v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M3 12h2M19 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4" />
        </Svg>
      );
    case "moon":
      return (
        <Svg size={size}>
          <path d="M16 3.5A8.5 8.5 0 1 0 20.5 16 7 7 0 0 1 16 3.5Z" />
        </Svg>
      );
    case "calendar":
      return (
        <Svg size={size}>
          <rect x="4" y="5" width="16" height="15" rx="2" />
          <path d="M8 3v4M16 3v4M4 10h16" />
        </Svg>
      );
    case "chevron":
      return (
        <Svg size={size}>
          <path d="m9 6 6 6-6 6" />
        </Svg>
      );
    case "plus":
      return (
        <Svg size={size}>
          <path d="M12 5v14M5 12h14" />
        </Svg>
      );
    case "download":
      return (
        <Svg size={size}>
          <path d="M12 4v12" />
          <path d="m7 12 5 5 5-5" />
          <path d="M5 20h14" />
        </Svg>
      );
    case "shield":
      return (
        <Svg size={size}>
          <path d="M12 3 4 7v6c0 5 3.5 7.5 8 9 4.5-1.5 8-4 8-9V7l-8-4Z" />
        </Svg>
      );
    case "org":
      return (
        <Svg size={size}>
          <path d="M12 3 4 7v10l8 4 8-4V7l-8-4Z" />
          <path d="M12 11v10M4 7l8 4 8-4" />
        </Svg>
      );
    case "check":
      return (
        <Svg size={size}>
          <path d="M5 12.5 9.2 17 19 7" />
        </Svg>
      );
    case "x":
      return (
        <Svg size={size}>
          <path d="M6 6l12 12M18 6 6 18" />
        </Svg>
      );
    case "trash":
      return (
        <Svg size={size}>
          <path d="M4 7h16" />
          <path d="M9 7V5h6v2" />
          <path d="M7 7l1 13h8l1-13" />
          <path d="M10 11v6M14 11v6" />
        </Svg>
      );
    case "search":
      return (
        <Svg size={size}>
          <circle cx="11" cy="11" r="6" />
          <path d="m16 16 4 4" />
        </Svg>
      );
    case "mail":
      return (
        <Svg size={size}>
          <rect x="3" y="6" width="18" height="12" rx="2" />
          <path d="m4 8 8 6 8-6" />
        </Svg>
      );
    case "pin":
      return (
        <Svg size={size}>
          <path d="M12 21s-6-5.2-6-10a6 6 0 1 1 12 0c0 4.8-6 10-6 10Z" />
          <circle cx="12" cy="11" r="2" />
        </Svg>
      );
    case "clock":
      return (
        <Svg size={size}>
          <circle cx="12" cy="12" r="8" />
          <path d="M12 8v5l3 2" />
        </Svg>
      );
    case "flag":
      return (
        <Svg size={size}>
          <path d="M6 4v16" />
          <path d="M6 5h11l-2 3.5L17 12H6" />
        </Svg>
      );
    case "home":
      return (
        <Svg size={size}>
          <path d="M4 11 12 4l8 7" />
          <path d="M6 10v10h12V10" />
        </Svg>
      );
    case "snack":
      return (
        <Svg size={size}>
          <path d="M5 10h14l-1.2 9H6.2L5 10Z" />
          <path d="M8 10V8a4 4 0 0 1 8 0v2" />
        </Svg>
      );
    case "shirt":
      return (
        <Svg size={size}>
          <path d="M8 5 4 8l2 2 2-1v10h8V9l2 1 2-2-4-3-2 2h-4L8 5Z" />
        </Svg>
      );
    case "info":
      return (
        <Svg size={size}>
          <circle cx="12" cy="12" r="8" />
          <path d="M12 11v5M12 8h.01" />
        </Svg>
      );
    case "star":
      return (
        <Svg size={size}>
          <path d="m12 3 2.4 5.4L20 9.2l-4 4.1.9 5.7L12 16.8 7.1 19l.9-5.7-4-4.1 5.6-.8L12 3Z" />
        </Svg>
      );
    case "globe":
      return (
        <Svg size={size}>
          <circle cx="12" cy="12" r="8" />
          <path d="M4 12h16M12 4c2.5 2.8 2.5 13.2 0 16M12 4c-2.5 2.8-2.5 13.2 0 16" />
        </Svg>
      );
    case "film":
      return (
        <Svg size={size}>
          <rect x="3" y="6" width="18" height="12" rx="2" />
          <path d="M7 6v12M17 6v12M3 10h4M3 14h4M17 10h4M17 14h4" />
        </Svg>
      );
    case "eval":
      return (
        <Svg size={size}>
          <path d="M4 19V9M10 19V5M16 19v-7M22 19H2" />
        </Svg>
      );
    case "edit":
      return (
        <Svg size={size}>
          <path d="M4 20h4l11-11-4-4L4 16z" />
          <path d="m13 7 4 4" />
        </Svg>
      );
    case "copy":
      return (
        <Svg size={size}>
          <rect x="8" y="8" width="12" height="12" rx="2" />
          <path d="M4 16V6a2 2 0 0 1 2-2h10" />
        </Svg>
      );
    case "unpin":
      return (
        <Svg size={size}>
          <path d="M12 17v5" />
          <path d="M8 3h8l-1 7 3 3H6l3-3-1-7Z" />
          <path d="m4 4 16 16" />
        </Svg>
      );
    case "box":
      return (
        <Svg size={size}>
          <path d="M3 8 12 4l9 4-9 4-9-4Z" />
          <path d="M3 8v8l9 4 9-4V8" />
          <path d="M12 12v8" />
        </Svg>
      );
    case "trophy":
      return (
        <Svg size={size}>
          <path d="M8 21h8" />
          <path d="M12 17v4" />
          <path d="M7 4h10v5a5 5 0 0 1-10 0V4Z" />
          <path d="M7 6H5a2 2 0 0 0 2 4h0" />
          <path d="M17 6h2a2 2 0 0 1-2 4h0" />
        </Svg>
      );
    case "whistle":
      return (
        <Svg size={size}>
          <circle cx="8.5" cy="14" r="4.5" />
          <path d="M12.5 12.2 21 9.5v5.2l-8.5-1.2" />
          <path d="M8.5 9.5V7" />
          <path d="M6.2 7h4.6" />
        </Svg>
      );
    case "send":
      return (
        <Svg size={size}>
          <path d="m22 2-7 20-4-9-9-4 20-7Z" />
          <path d="M22 2 11 13" />
        </Svg>
      );
    case "eye":
      return (
        <Svg size={size}>
          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
          <circle cx="12" cy="12" r="3" />
        </Svg>
      );
    case "chevronDown":
      return (
        <Svg size={size}>
          <path d="m6 9 6 6 6-6" />
        </Svg>
      );
    case "layers":
      return (
        <Svg size={size}>
          <path d="m12 3 9 5-9 5-9-5 9-5Z" />
          <path d="m3 12 9 5 9-5" />
          <path d="m3 16.5 9 5 9-5" />
        </Svg>
      );
    case "puzzle":
      return (
        <Svg size={size}>
          <path d="M8 4h3.2a2 2 0 1 1 3.6 0H18a2 2 0 0 1 2 2v3.2a2 2 0 1 1 0 3.6V18a2 2 0 0 1-2 2h-3.2a2 2 0 1 0-3.6 0H8a2 2 0 0 1-2-2v-3.2a2 2 0 1 0 0-3.6V6a2 2 0 0 1 2-2Z" />
        </Svg>
      );
    case "checkSquare":
      return (
        <Svg size={size}>
          <rect x="4" y="4" width="16" height="16" rx="2.5" />
          <path d="m8 12 2.6 2.6L16.5 9" />
        </Svg>
      );
    case "receipt":
      return (
        <Svg size={size}>
          <path d="M6 3h12v18l-2-1.4L14 21l-2-1.4L10 21l-2-1.4L6 21V3Z" />
          <path d="M9 8h6M9 12h6M9 16h4" />
        </Svg>
      );
    case "link":
      return (
        <Svg size={size}>
          <path d="M10 13a5 5 0 0 0 7.1 0l1.4-1.4a5 5 0 0 0-7.1-7.1L10 5.9" />
          <path d="M14 11a5 5 0 0 0-7.1 0L5.5 12.4a5 5 0 0 0 7.1 7.1L14 18.1" />
        </Svg>
      );
    case "bank":
      return (
        <Svg size={size}>
          <path d="M3 10 12 4l9 6" />
          <path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8" />
          <path d="M3 18h18" />
          <path d="M2 21h20" />
        </Svg>
      );
    case "undo":
      return (
        <Svg size={size}>
          <path d="M9 14 4 9l5-5" />
          <path d="M4 9h10.5a5.5 5.5 0 1 1 0 11H12" />
        </Svg>
      );
    case "person":
      return (
        <Svg size={size}>
          <circle cx="12" cy="8" r="3.2" />
          <path d="M5 19c.8-3.4 3.4-5.2 7-5.2s6.2 1.8 7 5.2" />
        </Svg>
      );
    case "card":
      return (
        <Svg size={size}>
          <rect x="3" y="6" width="18" height="13" rx="2" />
          <path d="M3 10h18" />
          <path d="M7 15h4" />
        </Svg>
      );
    case "tag":
      return (
        <Svg size={size}>
          <path d="M20 13.2 12.8 20.4a2 2 0 0 1-2.8 0L3.6 14a2 2 0 0 1 0-2.8L10.8 4H20v9.2Z" />
          <circle cx="16" cy="8" r="1.2" />
        </Svg>
      );
    case "football":
      return (
        <Svg size={size}>
          <ellipse cx="12" cy="12" rx="9" ry="5.5" transform="rotate(-35 12 12)" />
          <path d="M9.2 12.6 14.8 9.4" />
          <path d="M10.4 10.6l1 1M12.2 9.6l1 1" />
        </Svg>
      );
    case "cheer":
      return (
        <Svg size={size}>
          <path d="M12 4v4" />
          <path d="M8 7c0 4 1.6 7 4 9 2.4-2 4-5 4-9" />
          <path d="M7 20c1.4-2 3-3 5-3s3.6 1 5 3" />
        </Svg>
      );
    case "upload":
      return (
        <Svg size={size}>
          <path d="M12 16V5" />
          <path d="m7 9 5-5 5 5" />
          <path d="M5 19h14" />
        </Svg>
      );
    case "brand":
      return (
        <Svg size={size}>
          <circle cx="12" cy="12" r="8" />
          <path d="M12 4a8 8 0 0 1 0 16" />
          <circle cx="12" cy="12" r="2.5" />
        </Svg>
      );
    case "phone":
      return (
        <Svg size={size}>
          <rect x="8" y="3" width="8" height="18" rx="2" />
          <path d="M11 18h2" />
        </Svg>
      );
    case "laptop":
      return (
        <Svg size={size}>
          <rect x="4" y="5" width="16" height="11" rx="1.5" />
          <path d="M2 19h20" />
        </Svg>
      );
    case "medal":
      return (
        <Svg size={size}>
          <circle cx="12" cy="14" r="5" />
          <path d="M9 4h6l-1.5 5h-3L9 4Z" />
        </Svg>
      );
    case "lock":
      return (
        <Svg size={size}>
          <rect x="5" y="11" width="14" height="10" rx="2" />
          <path d="M8 11V8a4 4 0 0 1 8 0v3" />
        </Svg>
      );
    case "alert":
      return (
        <Svg size={size}>
          <path d="M12 4 3 20h18L12 4Z" />
          <path d="M12 10v4M12 17h.01" />
        </Svg>
      );
    case "inbox":
      return (
        <Svg size={size}>
          <path d="M4 13h4l2 3h4l2-3h4v6H4v-6Z" />
          <path d="M4 13 6 5h12l2 8" />
        </Svg>
      );
    default:
      return (
        <Svg size={size}>
          <circle cx="12" cy="12" r="7" />
        </Svg>
      );
  }
}

export function CheckMark({ size = "sm" }: { size?: "sm" | "md" }) {
  return (
    <span className={`ck ${size}`} aria-hidden="true">
      <svg viewBox="0 0 12 10" fill="none" aria-hidden="true">
        <path
          d="M1.5 5.2 4.4 8.1 10.5 1.7"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

export function DateTile({ month, day, tone }: { month: string; day: string; tone?: string }) {
  return (
    <span className={`dt ${tone ?? ""}`}>
      <span className="m">{month}</span>
      <span className="d">{day}</span>
    </span>
  );
}
