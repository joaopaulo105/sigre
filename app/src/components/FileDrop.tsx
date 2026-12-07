// Área de "arraste e solte" para importar arquivos.
import { useRef, useState, type ReactNode } from 'react';
import { CloudUpload } from 'lucide-react';
import { Button, cx } from './ui';

export function FileDrop({ aceitar, onArquivo, texto, subtexto, botao = 'Selecionar Arquivo', compacto, corBotao = 'primary' }: {
  aceitar: string; onArquivo: (f: File) => void; texto: ReactNode; subtexto?: ReactNode; botao?: string; compacto?: boolean; corBotao?: 'primary' | 'blue';
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [sobre, setSobre] = useState(false);
  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setSobre(true); }}
      onDragLeave={() => setSobre(false)}
      onDrop={(e) => { e.preventDefault(); setSobre(false); const f = e.dataTransfer.files?.[0]; if (f) onArquivo(f); }}
      className={cx('flex flex-col items-center justify-center rounded-lg border-2 border-dashed text-center transition', compacto ? 'gap-1 py-5' : 'gap-2 py-8',
        sobre ? 'border-agua bg-green-50' : 'border-linha-forte bg-fundo/40')}>
      <CloudUpload size={compacto ? 22 : 26} className="text-texto-3" strokeWidth={1.5} />
      <p className="text-sm text-texto-2">{texto}</p>
      {subtexto && <p className="text-xs text-texto-3">{subtexto}</p>}
      <Button variant={corBotao} size="sm" className="mt-1 min-w-[180px]" onClick={() => ref.current?.click()}>{botao}</Button>
      <input ref={ref} type="file" accept={aceitar} hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) onArquivo(f); e.target.value = ''; }} />
    </div>
  );
}
