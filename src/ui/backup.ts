// Backup do progresso (exportar e importar o .json), tirado do main.ts (ponto 7 da auditoria). O que ele usa do jogo chega por
// `BackupHost`; os botões continuam no main.ts, que chama as funções devolvidas.
import { MODES } from '../core/modes';
import { THEMES } from '../themes/themes';
import { cleanDaily } from './daily';
import { cleanFieldbook } from './fieldbook';
import { cleanScenes } from './scenes';
import type { Hud } from './hud';
import { cleanHintLog } from './hintStock';
import { cleanMarks } from './marks';
import { cleanProgress } from './progress';
import { importableSave, parseSave } from './save';
import { exportKeys, importKeys } from './storage';
import { parseVolumes, volumeText } from './volume';

/** O que o backup usa do main.ts. */
export interface BackupHost {
  readonly hud: Hud;
}

/** Monta o backup sobre o main.ts e põe no `body` o campo de arquivo escondido: devolve o que os botões chamam. */
export function backup(h: BackupHost) {
  const { hud } = h;

  /** Baixa um .json com tudo o que o jogo guarda no navegador (partida, progresso, preferências). */
  function exportProgress() {
    const blob = new Blob([JSON.stringify(exportKeys('retalhos.'), null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `retalhos-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    hud.toast('Progresso exportado.');
  }

  let pendingImport: (() => void) | null = null;

  /** Lê o arquivo escolhido, confere campo a campo e, se tudo estiver certo, pergunta, grava e recarrega. */
  function importProgress(file: File) {
    if (file.size > 3_000_000) return hud.toast('O arquivo é grande demais para ser um backup.');
    void file.text().then((text) => {
      let json: unknown;
      try {
        json = JSON.parse(text);
      } catch {
        return hud.toast('O arquivo não é um JSON válido.');
      }
      const themeIds = THEMES.map((t) => t.id);
      // Confere sem gravar (armazenamento falso) para só então perguntar; a gravação real repete a mesma conferência.
      const mem = new Map<string, string>();
      const fake = { get length() { return mem.size; }, key: (i: number) => [...mem.keys()][i] ?? null, getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
      const modeIds = MODES.map((m) => m.id);
      // Marcas e dias do desafio: o que não tiver o formato sai, e o resto é gravado limpo.
      const check = (k: string, v: string) =>
        k === 'save' ? (importableSave(v) ? v : null)
        : k === 'progress' ? cleanProgress(v, themeIds)
        : k === 'marks' ? JSON.stringify(cleanMarks(v, modeIds))
        : k === 'daily' ? JSON.stringify(cleanDaily(v))
        : k === 'caderno' ? JSON.stringify(cleanFieldbook(v, themeIds))
        : k === 'cenas' ? JSON.stringify(cleanScenes(v, themeIds))
        : k === 'ajudas' ? JSON.stringify(cleanHintLog(v))
        : k === 'volume' ? volumeText(parseVolumes(v))
        : v;
      const dry = importKeys(json, 'retalhos.', check, fake);
      if (!dry.ok) return hud.toast(dry.error);
      // A partida de versão anterior entra e cai no carregamento: quem importa fica sabendo antes de trocar a dele por ela.
      const stale = parseSave(mem.get('retalhos.save') ?? null).old ? ' A partida do arquivo é de uma versão anterior do jogo e <b>não vai abrir</b>: vêm só os recordes, o progresso e as preferências.' : '';
      hud.showModal(`
      <h2 id="modal-title">Importar progresso</h2>
      <p>O arquivo tem ${dry.count} itens. Importar <b>substitui</b> a partida salva e o progresso deste navegador por eles.${stale} Não dá para desfazer.</p>
      <div class="row"><button class="primary" type="button" data-act="import-go">Importar e recarregar</button><button class="secondary" type="button" data-act="close">Cancelar</button></div>`);
      pendingImport = () => {
        const r = importKeys(json, 'retalhos.', check);
        if (!r.ok) return hud.toast(r.error);
        location.reload();
      };
    });
  }
  const importInput = document.createElement('input');
  importInput.type = 'file';
  importInput.accept = 'application/json,.json';
  importInput.hidden = true;
  importInput.addEventListener('change', () => {
    const f = importInput.files?.[0];
    importInput.value = '';
    if (f) importProgress(f);
  });
  document.body.appendChild(importInput);

  return {
    exportProgress,
    /** Abre a escolha do arquivo. */
    pickImport: () => importInput.click(),
    /** O "Importar e recarregar" do cartão de confirmação. */
    confirmImport: () => pendingImport?.(),
  };
}
