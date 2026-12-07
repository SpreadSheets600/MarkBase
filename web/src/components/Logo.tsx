import { Bookmark } from "lucide-react";

export const Logo = ({ size = 32 }: { size?: number }) => (
  <Bookmark
    style={{ width: size, height: size }}
    className="shrink-0 text-primary"
    fill="currentColor"
    strokeWidth={1.5}
    aria-hidden
  />
);
