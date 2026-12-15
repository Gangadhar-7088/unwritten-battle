import Image from "next/image";
import Link from "next/link";

type BrandLogoProps = {
  size?: "sm" | "md" | "lg";
  subtitle?: string;
  href?: string;
};

export function BrandLogo({ size = "md", subtitle, href = "/" }: BrandLogoProps) {
  const px = size === "lg" ? 80 : size === "sm" ? 36 : 44;
  const imageSize =
    size === "lg" ? "w-20 h-20" : size === "sm" ? "w-9 h-9" : "w-11 h-11";
  const textSize =
    size === "lg" ? "text-2xl sm:text-3xl" : size === "sm" ? "text-base" : "text-lg sm:text-xl";

  const content = (
    <div className="flex items-center gap-3 group">
      <div className="relative shrink-0">
        <div className="absolute inset-0 rounded-xl bg-gradient-to-tr from-purple-600/50 to-amber-400/40 blur-md opacity-75 group-hover:opacity-100 transition" />
        <Image
          src="/logo.webp"
          alt="UNWRITTEN BATTLE Logo"
          width={px}
          height={px}
          className={`${imageSize} relative rounded-xl object-contain bg-[#090912] border border-purple-500/40 p-0.5`}
        />
      </div>
      <div className="leading-tight">
        <div className={`${textSize} font-black tracking-wide uppercase`}>
          <span className="text-white">UNWRITTEN</span>{" "}
          <span className="bg-gradient-to-r from-purple-400 via-fuchsia-400 to-amber-400 bg-clip-text text-transparent">
            BATTLE
          </span>
        </div>
        {subtitle && (
          <p className="text-[11px] font-semibold tracking-widest uppercase text-amber-400/90 mt-0.5">
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );

  if (!href) return content;

  return (
    <Link href={href} className="inline-flex items-center">
      {content}
    </Link>
  );
}
