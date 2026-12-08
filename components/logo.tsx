import Link from "next/link";
import Image from "next/image";

export function Logo({
  height = 32,
  className = "",
}: {
  height?: number;
  className?: string;
}) {
  return (
    <Link href="/" className={`flex items-center ${className}`} aria-label="SkyyStream">
      <Image
        src="/skyy-logo.png"
        alt="SkyyStream"
        width={Math.round(height * 2.1)}
        height={height}
        priority
        style={{ height, width: "auto" }}
        className="drop-shadow-[0_0_20px_rgba(123,44,191,0.6)]"
      />
    </Link>
  );
}
