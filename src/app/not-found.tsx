import Link from "next/link";
import { TileRule } from "@/components/civic";
import { LogoMark } from "@/components/Logo";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center">
      <div className="tile-frame px-6 py-10">
        <LogoMark className="mx-auto size-14" />
        <p className="mt-4 text-xs font-semibold uppercase tracking-widest text-telha">Erro 404</p>
        <h1 className="mt-2 font-serif text-3xl font-semibold">Página não encontrada</h1>
        <p className="mt-2 text-muted">Este endereço não existe ou mudou. Pode voltar ao início ou pesquisar nos documentos.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Link href="/" className="btn no-underline">Voltar ao início</Link>
          <Link href="/resumos" className="btn-quiet no-underline">Pesquisar</Link>
        </div>
      </div>
      <div className="mt-4">
        <TileRule />
      </div>
    </div>
  );
}
