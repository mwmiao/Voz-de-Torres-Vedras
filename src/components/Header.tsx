"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { LogoMark, Wordmark } from "@/components/Logo";

/** O que se procura mais vezes: sempre à vista no ecrã largo. */
const MAIN_LINKS = [
  { href: "/alertas", label: "Alertas" },
  { href: "/seguranca", label: "Segurança" },
  { href: "/reunioes", label: "Reuniões e decisões" },
  { href: "/contratos", label: "Contratos" },
  { href: "/orcamento", label: "Orçamento" },
];

/** Consulta menos frequente: agrupada em «Mais» no ecrã largo, em lista no telemóvel. */
const MORE_LINKS = [
  { href: "/dossies", label: "Assuntos em curso" },
  { href: "/camara", label: "Eleitos" },
  { href: "/metricas", label: "Métricas" },
  { href: "/fontes", label: "Fontes" },
];

export function Header() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const [more, setMore] = useState(false);
  const moreBox = useRef<HTMLLIElement>(null);
  const moreButton = useRef<HTMLButtonElement>(null);
  const [shownPath, setShownPath] = useState(pathname);
  if (shownPath !== pathname) {
    setShownPath(pathname);
    setOpen(false);
    setMore(false);
  }

  useEffect(() => {
    if (!more) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setMore(false);
      moreButton.current?.focus();
    };
    const onPointer = (event: PointerEvent) => {
      if (!moreBox.current?.contains(event.target as Node)) setMore(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [more]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const current = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper/90 backdrop-blur-md supports-[not(backdrop-filter:blur(1px))]:bg-paper">
      <div className="mx-auto flex max-w-shell flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-1.5 sm:py-2">
        <div className="flex items-center gap-4">
          <Link href="/" aria-label="Voz de Torres Vedras, página inicial" className="flex min-h-11 items-center gap-2.5 no-underline">
            <LogoMark className="size-10 shrink-0" />
            <Wordmark />
          </Link>
          <p className="hidden border-l border-line pl-4 text-sm text-muted sm:block">Registos, dados e fontes</p>
        </div>
        <div className="lg:hidden">
          <button ref={button} type="button" className="btn-quiet" aria-expanded={open} aria-controls="navegacao" onClick={() => setOpen(!open)}>
            {open ? "Fechar" : "Menu"}
          </button>
        </div>
        {/* Pesquisa em todo o site: decisões, reuniões, contratos, concursos e documentos. */}
        <form role="search" method="get" action="/resumos" className="order-3 flex w-full gap-2 lg:order-none lg:w-80 ultra:order-5">
          <label className="min-w-0 flex-1">
            <span className="sr-only">Pesquisar em todo o site</span>
            <input type="search" name="q" className="field site-search" placeholder="Pesquisar no site" />
          </label>
          <button type="submit" className="btn-quiet site-search">Pesquisar</button>
        </form>
        <nav id="navegacao" aria-label="Principal" className={`${open ? "block" : "hidden"} order-4 w-full lg:block ultra:order-none ultra:w-auto`}>
          <ul className="flex flex-col gap-0.5 py-2 lg:-mx-2 lg:flex-row lg:py-0">
            <li className="lg:hidden">
              <Link href="/" aria-current={current("/") ? "page" : undefined} className="nav-link">Início</Link>
            </li>
            {MAIN_LINKS.map((link) => (
              <li key={link.href}>
                <Link href={link.href} aria-current={current(link.href) ? "page" : undefined} className="nav-link">
                  {link.label}
                </Link>
              </li>
            ))}
            {/* Mobile: as restantes páginas seguem na mesma lista. */}
            {MORE_LINKS.map((link) => (
              <li key={link.href} className="lg:hidden">
                <Link href={link.href} aria-current={current(link.href) ? "page" : undefined} className="nav-link">
                  {link.label}
                </Link>
              </li>
            ))}
            <li ref={moreBox} className="relative hidden lg:block">
              <button
                ref={moreButton}
                type="button"
                className="nav-link"
                aria-expanded={more}
                aria-controls="navegacao-mais"
                aria-current={MORE_LINKS.some((link) => current(link.href)) ? "page" : undefined}
                onClick={() => setMore(!more)}
              >
                Mais
                <svg aria-hidden="true" viewBox="0 0 12 12" className="ml-1 inline size-3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M2.5 4.5 6 8l3.5-3.5" /></svg>
              </button>
              <ul id="navegacao-mais" hidden={!more} className="nav-more">
                {MORE_LINKS.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} aria-current={current(link.href) ? "page" : undefined} className="nav-link">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </li>
          </ul>
        </nav>
      </div>
    </header>
  );
}
