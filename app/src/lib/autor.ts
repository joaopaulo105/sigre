// Nome de quem está usando o sistema, para os registros de auditoria feitos pelas regras de negócio.
let nome = 'Sistema';
export const definirAutor = (n?: string) => { nome = n || 'Sistema'; };
export const autorAtual = () => nome;
