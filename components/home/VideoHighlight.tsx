import Link from "next/link";
import { Container } from "@/components/ui/Container";
import { LinkButton } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { VIDEOS_CATEGORY, videoTools } from "@/data/videos";

/**
 * Destaque das ferramentas ativas da categoria Vídeos.
 */
export function VideoHighlight() {
  const activeTools = videoTools.filter((tool) => tool.status === "ativo");

  return (
    <section className="border-b border-brand-primary/10 bg-white">
      <Container className="py-12 sm:py-16">
        <div className="rounded-xl border border-brand-primary/15 bg-white p-6 sm:p-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
            <div className="max-w-xl">
              <p className="text-sm font-semibold uppercase tracking-wider text-brand-accent-dark">{VIDEOS_CATEGORY.name}</p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-zinc-900">
                {VIDEOS_CATEGORY.title}
              </h2>
              <p className="mt-3 text-zinc-600">{VIDEOS_CATEGORY.description}</p>
              <p className="mt-2 text-sm text-zinc-500">
                O split-screen é grátis e sem cadastro: os vídeos são enviados ao servidor para processamento.
                Vídeo com IA exige conta e créditos; a importação do Instagram exige conta e pode depender do plano.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <LinkButton href={VIDEOS_CATEGORY.path}>Ver ferramentas de vídeo</LinkButton>
              </div>
            </div>
            <ul className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2 lg:w-auto lg:min-w-[19rem]">
              {activeTools.map((tool) => (
                <li key={tool.id}>
                  <Link
                    href={tool.path}
                    className="flex h-full items-center gap-2.5 rounded-lg border border-zinc-200 bg-zinc-50/60 px-3 py-2.5 text-sm font-medium text-zinc-800 transition-colors hover:border-brand-primary/40 hover:text-brand-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-accent"
                  >
                    <Icon name={tool.icon} className="h-4 w-4 shrink-0 text-brand-primary" />
                    {tool.shortName}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Container>
    </section>
  );
}
