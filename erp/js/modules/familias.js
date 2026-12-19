/* Módulo Famílias: membros da casa e responsáveis autorizados para retirada no Kids. */
import { esc } from '../../../assets/js/shared/utils.js';
import { tabela, registrarAcoes } from '../core/state.js';
import { abrirFicha } from '../core/ui.js';

export const membrosDa = fid => [
  ...tabela('pessoas').filter(p => p.familia === fid),
  ...tabela('criancas').filter(k => k.familia === fid).map(k => ({ ...k, tipo: 'Criança', kids: 1 }))
];

export const responsaveisDa = fid =>
  tabela('pessoas').filter(p => p.familia === fid && ['Responsável', 'Cônjuge'].includes(p.parentesco) && p.status !== 'Falecido');

export function verFamilia(fid) {
  const f = tabela('familias').find(x => x.id === fid);
  if (!f) return;
  const ms = membrosDa(fid);
  abrirFicha(`<h3>👨‍👩‍👧 ${esc(f.nome)}</h3>
    <p class="desc-mod">${[f.bairro, f.endereco, f.telefone].filter(Boolean).map(esc).join(' · ') || 'Sem endereço cadastrado'}</p>
    ${ms.length ? `<ul class="lista-p">${ms.map(p => `<li><span>${p.kids ? '🧸' : '👤'} ${p.kids ? esc(p.nome) : `<button type="button" class="link" data-acao="ficha" data-id="${esc(p.id)}">${esc(p.nome)}</button>`}
      <small style="color:var(--muted)"> · ${esc(p.kids ? 'Criança (Kids)' : (p.parentesco || p.tipo || ''))}</small></span>
      ${['Responsável', 'Cônjuge'].includes(p.parentesco) ? '<span class="tag verde">pode buscar no Kids</span>' : ''}</li>`).join('')}</ul>`
      : '<p class="desc-mod">Ninguém vinculado ainda. Abra o cadastro da pessoa e escolha esta família.</p>'}`);
}

registrarAcoes({
  'ver-familia': el => verFamilia(el.dataset.id)
});
