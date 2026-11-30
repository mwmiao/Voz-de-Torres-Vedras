"use client";

import Link from "next/link";
import { TileRule } from "@/components/civic";
import { LogoMark } from "@/components/Logo";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center">
      <div className="tile-frame px-6 py-10">
        <LogoMark className="mx-auto size-14" />
        <p className="mt-4 text-xs font-semibold uppercase tracking-widest text-telha">Erro</p>
        <h1 className="mt-2 font-serif text-3xl font-semibold">Não foi possível abrir esta página</h1>
        <p className="mt-2 text-muted">Ocorreu um erro ao ler os dados. Os documentos oficiais continuam disponíveis nos sites de origem.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button type="button" className="btn" onClick={reset}>Tentar novamente</button>
          <Link href="/" className="btn-quiet no-underline">Voltar ao início</Link>
        </div>
      </div>
      <div className="mt-4">
        <TileRule />
      </div>
    </div>
  );
}
