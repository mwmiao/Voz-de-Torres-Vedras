import Link from "next/link";
import { LogoMark } from "@/components/Logo";

export function Footer() {
  return (
    <footer className="on-azul ameias-edge mt-20 bg-ink text-paper">
      <div className="mx-auto grid max-w-shell gap-6 px-4 pb-6 pt-12 md:grid-cols-[2fr_1fr]">
        <div>
          <div className="flex items-center gap-3">
            <span className="rounded-lg bg-paper p-1.5">
              <LogoMark className="size-9" />
            </span>
            <p className="font-serif text-lg font-semibold">Registos, dados e fontes</p>
          </div>
          <p className="mt-4 max-w-prose text-base">
            Projeto cívico independente, de acesso público e sem registo. Não é um serviço do Município de Torres Vedras. Em caso de divergência, prevalece sempre o documento oficial.
          </p>
          <p className="mt-4 max-w-prose rounded-lg border border-paper/30 p-4 text-sm font-semibold">
            Projeto cívico independente. Não é o site oficial do Município de Torres Vedras.
          </p>
        </div>
        <nav aria-label="Rodapé" className="flex flex-col gap-1 text-sm">
          <Link href="/resumos" className="inline-flex min-h-11 items-center underline">Resumos simples</Link>
          <Link href="/estado-das-fontes" className="inline-flex min-h-11 items-center underline">Estado das fontes</Link>
          <Link href="/metodo" className="inline-flex min-h-11 items-center underline">Método e neutralidade</Link>
          <Link href="/privacidade" className="inline-flex min-h-11 items-center underline">Privacidade</Link>
        </nav>
      </div>
      <div className="mx-auto max-w-shell px-4 pb-6">
        <hr aria-hidden="true" className="border-t border-paper/20" />
        <p className="mt-3 text-sm text-paper/75">Feito com dados públicos.</p>
      </div>
    </footer>
  );
}
