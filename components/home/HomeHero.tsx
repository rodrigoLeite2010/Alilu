import { Container } from "@/components/ui/Container";
import { LinkButton } from "@/components/ui/Button";
import { HomeSearch } from "@/components/home/HomeSearch";
import { HomeFileActions } from "@/components/home/HomeFileActions";
import { SavedTools } from "@/components/tools/SavedTools";

/**
 * Primeira dobra da Home: mensagem curta (o que é o Alilu + o que dá para
 * fazer aqui) e a busca do catálogo em destaque, para quem já sabe o que
 * procura. Sem imagens grandes nem animação — só texto e um card branco,
 * para não pesar o carregamento.
 */
export function HomeHero() {
  return (
    <section className="border-b border-brand-primary/10 bg-[linear-gradient(180deg,#ffffff_0%,#f2f8f9_100%)]">
      <Container className="grid gap-8 py-12 md:grid-cols-2 md:items-start lg:py-16">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold uppercase tracking-wider text-brand-accent-dark">
            Utilitários gratuitos em português
          </p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-balance text-brand-primary-dark sm:text-5xl">
            Ferramentas simples para facilitar o seu dia a dia.
          </h1>
          <p className="mt-4 text-lg text-zinc-600">
            Geradores, PDFs, finanças, Instagram, validadores e dezenas de utilitários online em um só lugar.
          </p>
          <p className="mt-2 text-sm text-zinc-500">
            Calculadoras e utilitários públicos sem cadastro. Publicação, automação e recursos de IA podem exigir conta, plano ou créditos.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <LinkButton href="/utilitarios">Explorar ferramentas</LinkButton>
            <LinkButton href="#categorias" variant="secondary">
              Ver categorias
            </LinkButton>
          </div>
          <div className="mt-8">
            <HomeSearch />
          </div>
        </div>
        <div className="space-y-5">
          <HomeFileActions />
          <SavedTools />
        </div>
      </Container>
    </section>
  );
}
