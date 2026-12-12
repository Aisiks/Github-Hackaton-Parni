import Link from "next/link";

export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="mb-4 inline-flex h-10 items-center text-sm text-muted-foreground underline decoration-shelf underline-offset-4 hover:text-black hover:decoration-black"
    >
      {children}
    </Link>
  );
}
