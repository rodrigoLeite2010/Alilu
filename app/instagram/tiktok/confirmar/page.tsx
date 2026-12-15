import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { Container } from "@/components/ui/Container";
import { TikTokConfirmDestination } from "@/components/tiktok/TikTokConfirmDestination";

export const metadata: Metadata = {
  title: "Revisar publicação no TikTok | ALILU",
  robots: { index: false, follow: false },
};

interface ConfirmPageProps {
  searchParams: Promise<{ destino?: string }>;
}

export default async function TikTokConfirmPage({ searchParams }: ConfirmPageProps) {
  const session = await auth();
  if (!session?.user?.id) redirect("/entrar?callbackUrl=%2Finstagram%2Fpainel%2Fcalendario");
  const { destino } = await searchParams;
  return (
    <Container className="py-8 sm:py-10">
      <h1 className="mb-4 text-2xl font-bold tracking-tight text-zinc-900">Revisar publicação no TikTok</h1>
      {destino && /^[0-9a-f-]{36}$/i.test(destino) ? (
        <TikTokConfirmDestination destinationId={destino} />
      ) : (
        <p className="text-sm text-zinc-600">Publicação não encontrada.</p>
      )}
    </Container>
  );
}
