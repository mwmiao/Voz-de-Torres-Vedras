import type { SourceTier } from "@prisma/client";

/**
 * Catálogo das origens de dados. Só tem metadados, para poder ser lido pelas páginas;
 * a recolha de cada origem está em ingestion/sources.
 */

/** Feeds de notícias, cada um lido por uma origem de ocorrências e por uma de notícias recentes. */
export const NEWS_FEEDS = {
  rtv: "https://www.rtvon.pt/feed/",
  onfm: "https://onfm.pt/tag/torres-vedras/feed/",
} as const;

export type FetchMethod = "API" | "FICHEIRO" | "SCRAPER" | "TRANSCRICAO";

export type SourceGroup = "alertas" | "ocorrencias" | "noticias";

export type SourceMode = "automatic" | "manual" | "disabled";

/** Grupos consultados com mais frequência do que o resto, em `npm run update:alerts`. */
export const FREQUENT_GROUPS: readonly SourceGroup[] = ["alertas", "ocorrencias", "noticias"];

export type SourceDefinition = {
  id: string;
  name: string;
  baseUrl: string;
  method: FetchMethod;
  frequencyHours: number;
  /** Avisos urgentes, ocorrências e notícias recentes, consultados com mais frequência do que o resto. */
  group?: SourceGroup;
  /**
   * «automatic»: o recolhedor corre. «manual»: sem recolha automática permitida; entra só por registo
   * à mão em ocorrencias-curadas. «disabled»: não entra de nenhuma forma.
   */
  mode: SourceMode;
  /** Nível da fonte nas ocorrências. */
  tier?: SourceTier;
  /** Área geográfica que a fonte cobre. */
  coverage?: string;
  /**
   * Versão do recolhedor. Aumente-a quando a recolha ou a interpretação mudarem: na recolha seguinte,
   * a origem corre logo, sem esperar pela frequência, para que uma atualização não fique horas sem efeito.
   */
  version?: number;
  /** Sem artigos novos há mais dias do que isto, a origem é assinalada. */
  staleAfterDays?: number;
  description: string;
  /** Regras aplicadas ao validar os registos. */
  validation: string;
  /** Política de acesso: autenticação, limites e restrições conhecidas. */
  access: string;
  disabledReason?: string;
};

const DAY = 24;
const WEEK = 7 * DAY;

export const SOURCE_CATALOG: SourceDefinition[] = [
  {
    id: "am-documentos",
    name: "Assembleia Municipal: documentos publicados",
    baseUrl: "https://www.am-tvedras.pt/wp-json/wp/v2/media",
    method: "API",
    frequencyHours: DAY,
    mode: "automatic",
    description: "Atas, editais, moções, recomendações e relatórios em PDF, desde 2025, e as sessões convocadas nos editais.",
    validation: "URL oficial, título e data de publicação em cada documento.",
    access: "API pública do site, sem autenticação. Paginada, a 100 registos por página.",
  },
  {
    id: "am-editais",
    name: "Assembleia Municipal: editais e sessões",
    baseUrl: "https://www.am-tvedras.pt/wp-json/wp/v2/pages",
    method: "API",
    frequencyHours: DAY,
    mode: "automatic",
    description: "Editais publicados como páginas, de onde se obtêm as sessões convocadas.",
    validation: "Título com número de edital; sessão só com data reconhecida.",
    access: "API pública do site, sem autenticação. Paginada, a 100 registos por página.",
  },
  {
    id: "am-situacao-financeira",
    name: "Assembleia Municipal: situação financeira do Município",
    baseUrl: "https://www.am-tvedras.pt/sessoes/info-do-pres-da-camara/",
    method: "FICHEIRO",
    frequencyHours: DAY,
    mode: "automatic",
    description: "Disponibilidades e dívida, lidas das informações do Presidente da Câmara em PDF.",
    validation: "Falha se o PDF não tiver a data de referência e o total de disponibilidades.",
    access: "PDF públicos, localizados pela API do site.",
  },
  {
    id: "am-composicao",
    name: "Assembleia Municipal: composição e comissões",
    baseUrl: "https://www.am-tvedras.pt/composicao26/",
    method: "SCRAPER",
    frequencyHours: WEEK,
    mode: "automatic",
    description: "Deteta alterações nas páginas de composição e comissões.",
    validation: "Falha se a página não mencionar a mesa e os deputados municipais.",
    access: "Páginas públicas, a respeitar o robots.txt.",
  },
  {
    id: "base-contratos",
    name: "Portal BASE: contratos públicos",
    baseUrl: "https://dados.gov.pt/pt/datasets/contratos-publicos-portal-base-impic-contratos-de-2012-a-2026/",
    method: "API",
    frequencyHours: WEEK,
    mode: "automatic",
    description: "Contratos do Município e dos SMAS, a partir dos dados abertos do IMPIC.",
    validation: "Identificador, entidade adjudicante, preço numérico e URL do Portal BASE.",
    access: "API pública de dados.gov.pt, sem chave. Ficheiro anual comprimido, com cerca de 50 MB.",
  },
  {
    id: "base-anuncios",
    name: "Portal BASE: anúncios de procedimentos",
    baseUrl: "https://dados.gov.pt/pt/datasets/contratos-publicos-portal-base-impic-anuncios-de-2012-a-2026/",
    method: "API",
    frequencyHours: WEEK,
    mode: "automatic",
    description: "Concursos públicos e anúncios publicados em Diário da República.",
    validation: "NIF da entidade, número do anúncio e URL do Diário da República.",
    access: "API pública de dados.gov.pt, sem chave.",
  },
  {
    id: "base-modificacoes",
    name: "Portal BASE: modificações contratuais",
    baseUrl: "https://dados.gov.pt/pt/datasets/contratos-publicos-portal-base-impic-modificacoes-contratuais-de-2012-a-2026/",
    method: "API",
    frequencyHours: WEEK,
    mode: "automatic",
    description: "Alterações a contratos já registados.",
    validation: "Só entra se o contrato já existir na plataforma.",
    access: "API pública de dados.gov.pt, sem chave.",
  },
  {
    id: "cm-editais",
    name: "Câmara Municipal: editais",
    baseUrl: "https://www.cm-tvedras.pt/documentos/editaisatas/editaiscm",
    method: "SCRAPER",
    frequencyHours: DAY,
    mode: "automatic",
    description: "Editais e reuniões do Executivo convocadas.",
    validation: "Falha com menos de 100 editais ou sem o formato «Edital N.º».",
    access: "Sem API. Só páginas HTML públicas, a respeitar o robots.txt.",
  },
  {
    id: "cm-atas",
    name: "Câmara Municipal: atas",
    baseUrl: "https://www.cm-tvedras.pt/documentos/editaisatas/atascm",
    method: "SCRAPER",
    frequencyHours: DAY,
    mode: "automatic",
    description: "Índice de atas e de atas em minuta. Os PDF são ligados, mas não recolhidos.",
    validation: "Falha com menos de 50 atas.",
    access: "Sem API. O robots.txt exclui os PDF, pelo que só se lê o índice.",
  },
  {
    id: "cm-gestao",
    name: "Câmara Municipal: documentos de gestão",
    baseUrl: "https://www.cm-tvedras.pt/documentos/gestao/",
    method: "SCRAPER",
    frequencyHours: WEEK,
    mode: "automatic",
    description: "Orçamentos, alterações, execução e prestação de contas. Os PDF são ligados, mas não recolhidos.",
    validation: "Falha com menos de 50 documentos.",
    access: "Sem API. O robots.txt exclui os PDF, pelo que os valores não são extraídos.",
  },
  {
    id: "cm-regulamentos",
    name: "Câmara Municipal: regulamentos",
    baseUrl: "https://www.cm-tvedras.pt/documentos/regulamentos/",
    method: "SCRAPER",
    frequencyHours: WEEK,
    mode: "automatic",
    description: "Regulamentos municipais publicados.",
    validation: "Falha com menos de 10 regulamentos.",
    access: "Sem API. Só páginas HTML públicas, a respeitar o robots.txt.",
  },
  {
    id: "cm-contratacao",
    name: "Câmara Municipal: procedimentos de contratação",
    baseUrl: "https://www.cm-tvedras.pt/municipio/camara-municipal/contratacao-publica/",
    method: "SCRAPER",
    frequencyHours: WEEK,
    mode: "automatic",
    description: "Anúncios e relatórios de procedimentos em curso.",
    validation: "Falha com menos de 5 procedimentos.",
    access: "Sem API. O robots.txt exclui os PDF, pelo que só se lê a página.",
  },
  {
    id: "cm-composicao",
    name: "Câmara Municipal: composição e pelouros",
    baseUrl: "https://www.cm-tvedras.pt/o/composicaocm",
    method: "SCRAPER",
    frequencyHours: WEEK,
    mode: "automatic",
    description: "Eleitos do Executivo, forças políticas e pelouros.",
    validation: "Falha com menos de 7 eleitos.",
    access: "Sem API. Só páginas HTML públicas, a respeitar o robots.txt.",
  },
  {
    id: "ine-crime",
    name: "INE e DGPJ: crimes registados e população",
    baseUrl: "https://www.ine.pt/xurl/indx/0012261/PT",
    method: "API",
    frequencyHours: WEEK,
    mode: "automatic",
    description: "Crimes registados pelas autoridades policiais, taxa de criminalidade e população residente do concelho, por ano. Sem dados por freguesia nem por mês.",
    validation: "Falha se o INE não devolver Torres Vedras. Valores ocultos por segredo estatístico ficam assinalados.",
    access: "API pública do INE, sem chave.",
  },
  {
    id: "ipma-avisos",
    name: "IPMA: avisos meteorológicos",
    baseUrl: "https://api.ipma.pt/open-data/forecast/warnings/warnings_www.json",
    method: "API",
    frequencyHours: 1,
    group: "alertas",
    mode: "automatic",
    description: "Avisos amarelos, laranja e vermelhos para o distrito de Lisboa, que inclui Torres Vedras.",
    validation: "Só avisos do distrito de Lisboa, com início e fim válidos.",
    access: "Dados abertos do IPMA, sem chave.",
  },
  {
    id: "cm-avisos",
    name: "Câmara Municipal: avisos",
    baseUrl: "https://www.cm-tvedras.pt/artigos/avisos/",
    method: "SCRAPER",
    frequencyHours: 6,
    group: "alertas",
    mode: "automatic",
    description: "Trânsito, serviços, encerramentos e outros avisos publicados pelo Município.",
    validation: "Falha com menos de 3 avisos na página.",
    access: "Sem API. Só páginas HTML públicas, a respeitar o robots.txt.",
  },
  {
    id: "cm-prociv",
    name: "Proteção Civil Municipal: comunicados",
    baseUrl: "https://www.cm-tvedras.pt/outros/prociv/avisos/",
    method: "SCRAPER",
    frequencyHours: 6,
    group: "alertas",
    mode: "automatic",
    description: "Avisos e comunicados da Proteção Civil Municipal. Os PDF são ligados, mas não recolhidos.",
    validation: "Falha com menos de 3 comunicados.",
    access: "Sem API. O robots.txt exclui os PDF, pelo que só se lê a página.",
  },
  {
    id: "smas-avisos",
    name: "SMAS: avisos e interrupções",
    baseUrl: "https://www.smastv.pt/cliente/avisos-e-interrupcoes",
    method: "SCRAPER",
    frequencyHours: 3,
    group: "alertas",
    mode: "automatic",
    description: "Interrupções programadas, falhas de abastecimento e outros avisos.",
    validation: "Falha se as páginas de avisos deixarem de ter o título esperado.",
    access: "Sem API. Só páginas HTML públicas, a respeitar o robots.txt.",
  },
  {
    id: "alertas-curados",
    name: "Avisos oficiais registados à mão",
    baseUrl: "https://www.cm-tvedras.pt/artigos/avisos/",
    method: "TRANSCRICAO",
    frequencyHours: 1,
    group: "alertas",
    mode: "automatic",
    description: "Avisos oficiais de páginas sem estrutura legível, em prisma/data/alertas-curados.json.",
    validation: "Cada aviso exige uma ligação a um domínio oficial.",
    access: "Não é recolhida automaticamente.",
  },
  {
    id: "gnr-comunicados",
    version: 2,
    tier: "OFICIAL",
    coverage: "Nacional, filtrado para Torres Vedras",
    name: "GNR: comunicados de imprensa",
    baseUrl: "https://www.gnr.pt/comunicados.aspx",
    method: "SCRAPER",
    frequencyHours: 12,
    group: "ocorrencias",
    mode: "automatic",
    description: "Comunicados nacionais da GNR das duas últimas semanas que referem o concelho de Torres Vedras.",
    validation: "Exige data de publicação, data da ocorrência e uma freguesia ou localidade do concelho. Comunicados que referem vários concelhos ficam por verificar.",
    access: "Sem API. Só a primeira página pública de comunicados e os comunicados recentes; o servidor não publica robots.txt.",
  },
  {
    id: "noticias-ao-minuto",
    version: 2,
    tier: "IMPRENSA",
    coverage: "Nacional, filtrado para Torres Vedras",
    name: "Notícias ao Minuto: secção País",
    baseUrl: "https://www.noticiasaominuto.com/sitemap.xml",
    method: "SCRAPER",
    // O sitemap só mostra as últimas horas de notícias.
    frequencyHours: 3,
    group: "ocorrencias",
    mode: "automatic",
    description: "Notícias da secção País, muitas da agência Lusa, sobre ocorrências no concelho de Torres Vedras.",
    validation: "Só abre artigos com indícios de ocorrência no título. Exige data, freguesia ou localidade e a menção ao concelho.",
    access: "Lê o sitemap de notícias e os artigos, que o robots.txt permite. Os feeds RSS estão excluídos e não são usados.",
  },
  {
    id: "ocorrencias-curadas",
    version: 2,
    coverage: "Concelho de Torres Vedras",
    name: "Ocorrências verificadas à mão",
    baseUrl: "https://www.gnr.pt/comunicados.aspx",
    method: "TRANSCRICAO",
    // Ficheiro local: lido em cada ciclo, para que um registo novo apareça logo.
    frequencyHours: 0,
    group: "ocorrencias",
    mode: "automatic",
    description: "Ocorrências e publicações registadas por uma pessoa, em prisma/data/ocorrencias-curadas.json: notícias de sites sem recolha automática e publicações de Facebook, Instagram ou X.",
    validation: "Cada registo exige ligação direta, datas, categoria e área. O nível da fonte decide o estado; publicações com dados pessoais ficam sem ligação pública.",
    access: "Não é recolhida automaticamente.",
  },
  {
    id: "rtv-oeste",
    version: 3,
    staleAfterDays: 3,
    name: "RTV Oeste",
    baseUrl: NEWS_FEEDS.rtv,
    method: "API",
    frequencyHours: 3,
    group: "ocorrencias",
    mode: "automatic",
    tier: "IMPRENSA",
    coverage: "Torres Vedras e região Oeste",
    description: "Televisão e site regional: notícias locais, decisões municipais, segurança pública, proteção civil e mobilidade no Oeste.",
    validation: "Só artigos com indícios de ocorrência no título e menção ao concelho. Entram como «Reportado», ou «Em apuramento» se a situação estiver em curso.",
    access: "Feed RSS público do site (WordPress), que o robots.txt permite. Pedidos condicionais e até três páginas do feed.",
  },
  {
    id: "onfm-torres-vedras",
    version: 3,
    staleAfterDays: 4,
    name: "ON FM: Torres Vedras",
    baseUrl: NEWS_FEEDS.onfm,
    method: "API",
    frequencyHours: 3,
    group: "ocorrencias",
    mode: "automatic",
    tier: "IMPRENSA",
    coverage: "Concelho de Torres Vedras",
    description: "Rádio local: notícias de Torres Vedras, avisos municipais, obras na estrada, proteção civil e segurança. Também republica comunicados da Câmara, com a autoria preservada.",
    validation: "Como na RTV Oeste. Comunicados da Câmara republicados contam como fonte da Câmara, não como uma redação independente.",
    access: "Feed RSS público da etiqueta Torres Vedras, que o robots.txt permite.",
  },
  {
    id: "jn-torres-vedras",
    name: "Jornal de Notícias: Torres Vedras",
    baseUrl: "https://www.jn.pt/topico/torres-vedras",
    method: "SCRAPER",
    frequencyHours: 12,
    group: "ocorrencias",
    mode: "manual",
    tier: "IMPRENSA",
    coverage: "Nacional, com tópico sobre Torres Vedras",
    description: "Cobertura nacional sobre Torres Vedras. Fonte secundária: para pormenores locais prevalecem as fontes locais.",
    validation: "Registos à mão, com o nível 2.",
    access: "O robots.txt proíbe expressamente o uso de crawlers e outros métodos automáticos sem licença.",
    disabledReason: "O jornal proíbe a recolha automática sem licença. Artigos relevantes podem ser registados à mão em ocorrencias-curadas.",
  },
  {
    id: "noticias-rtv",
    staleAfterDays: 3,
    name: "RTV Oeste: notícias recentes",
    baseUrl: NEWS_FEEDS.rtv,
    method: "API",
    frequencyHours: 1,
    group: "noticias",
    mode: "automatic",
    tier: "IMPRENSA",
    coverage: "Torres Vedras, filtrado de um feed regional",
    description: "Só o título e a ligação de notícias sobre segurança e cortes em Torres Vedras, guardados durante 48 horas.",
    validation: "Exige a menção ao concelho e um título sobre segurança ou cortes. Assuntos sensíveis ficam de fora.",
    access: "Primeira página do feed RSS público do site, que o robots.txt permite. Os artigos não são abertos.",
  },
  {
    id: "noticias-onfm",
    staleAfterDays: 4,
    name: "ON FM: notícias recentes",
    baseUrl: NEWS_FEEDS.onfm,
    method: "API",
    frequencyHours: 1,
    group: "noticias",
    mode: "automatic",
    tier: "IMPRENSA",
    coverage: "Concelho de Torres Vedras",
    description: "Só o título e a ligação de notícias sobre segurança e cortes em Torres Vedras, guardados durante 48 horas.",
    validation: "Exige um título sobre segurança ou cortes. Assuntos sensíveis ficam de fora.",
    access: "Primeira página do feed RSS público da etiqueta Torres Vedras, que o robots.txt permite. Os artigos não são abertos.",
  },
  {
    id: "mastodon-torresvedras",
    version: 2,
    tier: "COMUNITARIA",
    coverage: "Etiquetas sobre Torres Vedras",
    name: "Mastodon: etiquetas de Torres Vedras",
    baseUrl: "https://masto.pt/api/v1/timelines/tag/torresvedras",
    method: "API",
    frequencyHours: 3,
    group: "ocorrencias",
    mode: "automatic",
    description: "Publicações públicas com as etiquetas configuradas em prisma/data/fontes-comunitarias.json. Fonte de nível 4, ou 3 para contas oficiais registadas.",
    validation: "Só publicações públicas com indícios de ocorrência e menção ao concelho. Entram como «Em apuramento» ou «Não confirmado»; publicações apagadas são arquivadas.",
    access: "API pública da instância, sem chave, a respeitar o robots.txt.",
  },
  {
    id: "telegram-canais",
    version: 2,
    tier: "COMUNITARIA",
    coverage: "Canais configurados",
    name: "Telegram: canais públicos",
    baseUrl: "https://t.me/s/",
    method: "SCRAPER",
    frequencyHours: 3,
    group: "ocorrencias",
    mode: "automatic",
    description: "Pré-visualização pública dos canais listados em prisma/data/fontes-comunitarias.json. Sem canais configurados, não faz pedidos.",
    validation: "Como no Mastodon. Partilhas de outros canais contam como o canal de origem.",
    access: "Páginas públicas t.me/s/, sem robots.txt publicado.",
  },
  {
    id: "redes-sociais-automaticas",
    tier: "COMUNITARIA",
    coverage: "Grupos e páginas locais",
    name: "Facebook, Instagram e X: recolha automática",
    baseUrl: "https://www.facebook.com/",
    method: "SCRAPER",
    frequencyHours: 3,
    group: "ocorrencias",
    mode: "manual",
    description: "Grupos locais, páginas comunitárias e contas em redes sociais fechadas.",
    validation: "Por definir.",
    access: "Exigem sessão iniciada e os termos de utilização proíbem a recolha automática.",
    disabledReason: "Sem acesso automático permitido. Publicações relevantes podem ser registadas à mão em ocorrencias-curadas, com o nível 3 ou 4.",
  },
  {
    id: "badaladas",
    tier: "IMPRENSA",
    coverage: "Concelho de Torres Vedras",
    name: "Badaladas: notícias locais",
    baseUrl: "https://www.badaladas.pt/",
    method: "SCRAPER",
    frequencyHours: 12,
    group: "ocorrencias",
    mode: "manual",
    description: "Semanário de Torres Vedras.",
    validation: "Por definir.",
    access: "O robots.txt proíbe expressamente a navegação automática sem licença.",
    disabledReason: "O jornal proíbe a recolha automática sem licença. As notícias relevantes podem ser registadas à mão, com ligação, em ocorrencias-curadas.",
  },
  {
    id: "psp-comunicados",
    tier: "OFICIAL",
    coverage: "Nacional",
    name: "PSP: comunicados",
    baseUrl: "https://www.psp.pt/",
    method: "SCRAPER",
    frequencyHours: 12,
    group: "ocorrencias",
    mode: "manual",
    description: "Comunicados da Polícia de Segurança Pública.",
    validation: "Por definir.",
    access: "As páginas de notícias recusam pedidos automáticos.",
    disabledReason: "O servidor rejeita os pedidos às páginas de notícias. Os comunicados relevantes podem ser registados à mão.",
  },
  {
    id: "anepc-ocorrencias",
    tier: "OFICIAL",
    coverage: "Nacional",
    name: "ANEPC: ocorrências em curso",
    baseUrl: "https://prociv.gov.pt/pt/",
    method: "API",
    frequencyHours: 1,
    group: "ocorrencias",
    mode: "manual",
    description: "Ocorrências de proteção e socorro registadas pela Autoridade Nacional de Emergência e Proteção Civil.",
    validation: "Por definir.",
    access: "O pedido ao robots.txt é rejeitado. Os agregadores não oficiais que republicam estes dados não são usados como fonte.",
    disabledReason: "Sem acesso oficial confirmado. Agregadores não oficiais não servem de fonte primária.",
  },
  {
    id: "anepc-avisos",
    name: "ANEPC: avisos à população",
    baseUrl: "https://prociv.gov.pt/pt/avisos-a-populacao/",
    method: "SCRAPER",
    frequencyHours: 6,
    mode: "disabled",
    description: "Avisos nacionais da Autoridade Nacional de Emergência e Proteção Civil.",
    validation: "Por definir.",
    access: "O pedido ao robots.txt é rejeitado pelo servidor, pelo que as regras de acesso não podem ser confirmadas.",
    disabledReason:
      "O servidor recusa a leitura do robots.txt e os conjuntos publicados em dados.gov.pt apontam para serviços antigos. Os avisos relevantes chegam pela Proteção Civil Municipal, e a página da ANEPC fica ligada em Alertas.",
  },
  {
    id: "dre-legislacao",
    name: "Diário da República: legislação relevante",
    baseUrl: "https://diariodarepublica.pt/",
    method: "SCRAPER",
    frequencyHours: WEEK,
    mode: "disabled",
    description: "Atos publicados que afetem o Município.",
    validation: "Por definir.",
    access: "Mapas do site públicos, sem indicação da entidade.",
    disabledReason:
      "Sem API pública: os mapas do site não indicam a entidade, pelo que filtrar Torres Vedras exigiria abrir cada ato. Os anúncios de procedimentos do Município chegam pela origem base-anuncios.",
  },
  {
    id: "transcricao-oficial",
    name: "Transcrição de documentos oficiais",
    baseUrl: "https://www.am-tvedras.pt/sessoes/editais/",
    method: "TRANSCRICAO",
    frequencyHours: 0,
    mode: "automatic",
    description: "Decisões, votos e valores transcritos de editais e atas. Atualizada por importação ou no seed.",
    validation: "Cada linha exige uma fonte de domínio oficial.",
    access: "Não é recolhida automaticamente.",
  },
];

export type SourceStatus = "ATIVA" | "DESATIVADA" | "SO_MANUAL";

export const SOURCE_STATUS_LABEL: Record<SourceStatus, string> = { ATIVA: "Ativa", DESATIVADA: "Desativada", SO_MANUAL: "Só manual" };

/** Estado público: uma transcrição corre em cada recolha, mas os registos são feitos à mão. */
export function sourceStatus(source: Pick<SourceDefinition, "mode" | "method">): SourceStatus {
  if (source.mode === "disabled") return "DESATIVADA";
  return source.mode === "manual" || source.method === "TRANSCRICAO" ? "SO_MANUAL" : "ATIVA";
}

export function frequencyLabel(source: Pick<SourceDefinition, "mode" | "frequencyHours" | "method">): string {
  if (source.mode !== "automatic") return "Sem recolha automática";
  if (source.method === "TRANSCRICAO") return "Lido em cada recolha";
  if (source.frequencyHours === 24) return "Diária";
  if (source.frequencyHours === 168) return "Semanal";
  return source.frequencyHours === 1 ? "De hora a hora" : `A cada ${source.frequencyHours} horas`;
}
