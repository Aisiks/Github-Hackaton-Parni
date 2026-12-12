import Link from "next/link";

export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="mb-3 inline-flex text-sm text-muted-foreground hover:text-foreground">
      ← {children}
    </Link>
  );
}
