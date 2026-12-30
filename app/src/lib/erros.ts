/** Regra de negócio que impede a operação. O ToastProvider mostra a mensagem na tela, sem quebrar o sistema. */
export class ErroRegra extends Error {
  constructor(message: string, public detalhe?: string) { super(message); this.name = 'ErroRegra'; }
}
