/**
 * Texto de um erro para as tabelas de estado das recolhas, que entram na cópia pública. As mensagens do
 * Prisma podem citar os dados pedidos, como um título: ficam só o tipo e o código. O erro completo
 * escreve-se na consola.
 */
export function publicErrorMessage(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  if (!error.name.startsWith("PrismaClient")) return error.message;
  const code = "code" in error && typeof error.code === "string" ? ` ${error.code}` : "";
  return `erro da base de dados (${error.name}${code})`;
}
