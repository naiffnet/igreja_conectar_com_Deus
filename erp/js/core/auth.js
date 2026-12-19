/* Autenticação do ERP (modo demonstração e Supabase Auth), sincronização e timeout LGPD (30 min). */
import { esc } from '../../../assets/js/shared/utils.js';
import { Nuvem } from './nuvem.js';
import { $, store, PERFIS, registrarAcoes } from './state.js';
import { definirDados } from './filiais-state.js';
import { montarMenu, rota, iniciar } from './router.js';

export function entrar(k) {
  store.perfil = k;
  sessionStorage.setItem('conectar_perfil', k);
  iniciar();
}

export async function entrarNuvem() {
  const { data: { user } } = await Nuvem.sb.auth.getUser();
  if (!user) return;
  const { data: u, error } = await Nuvem.sb.from('erp_usuarios').select('*').eq('user_id', user.id).maybeSingle();
  if (error) { alert('Não foi possível ler o seu perfil: ' + error.message); return; }
  if (!u?.papel || !PERFIS[u.papel]) {
    $('#login-nuvem').hidden = true;
    $('#login-espera').hidden = false;
    return;
  }
  store.usuario = u;
  store.perfil = u.papel;
  $('#conteudo').innerHTML = '<p class="desc-mod">Carregando os dados…</p>';
  try {
    definirDados(await Nuvem.carregar());
  } catch (e) {
    alert('Não foi possível carregar os dados: ' + e.message);
    return;
  }
  iniciar();
}

export async function recarregarNuvem() {
  if (!Nuvem.ativa || !store.perfil || Nuvem.ocupada()) return;
  try {
    definirDados(await Nuvem.carregar());
    montarMenu();
    rota();
  } catch (e) {
    console.error(e);
  }
}

export async function sair() {
  if (Nuvem.ativa) {
    if (Nuvem.ocupada() && !confirm('Ainda há alterações sendo salvas. Sair mesmo assim?')) return;
    await Nuvem.sb.auth.signOut();
    definirDados({});
    store.usuario = null;
    $('#login-espera').hidden = true;
    $('#login-nuvem').hidden = false;
    $('#lg-senha').value = '';
  }
  sessionStorage.removeItem('conectar_perfil');
  store.perfil = null;
  location.hash = '';
  $('#conteudo').replaceChildren();
  $('#app').hidden = true;
  $('#login').hidden = false;
}

export function montarLogin() {
  $('#login-demo').hidden = Nuvem.ativa;
  $('#login-nuvem').hidden = !Nuvem.ativa;
  if (!Nuvem.ativa) {
    $('#perfis').innerHTML = Object.entries(PERFIS).map(([k, p]) =>
      `<button type="button" data-acao="entrar" data-perfil="${esc(k)}"><span>${p.icone}</span><div><b>${esc(p.nome)}</b><small>${esc(p.desc)}</small></div></button>`).join('');
    return;
  }

  let criando = false;
  const msg = (t, ok) => {
    $('#lg-msg').textContent = t;
    $('#lg-msg').classList.toggle('ok', !!ok);
  };

  $('#lg-trocar').addEventListener('click', () => {
    criando = !criando;
    msg('');
    $('#lg-senha').value = '';
    $('#lg-nome-l').hidden = !criando;
    $('#lg-senha').autocomplete = criando ? 'new-password' : 'current-password';
    $('#lg-botao').textContent = criando ? 'Criar conta' : 'Entrar';
    $('#lg-trocar').textContent = criando ? 'Já tenho conta: entrar' : 'Primeiro acesso? Criar conta';
  });

  $('#lg-esqueci').addEventListener('click', async () => {
    const email = $('#lg-email').value.trim();
    if (!email) return msg('Digite o seu e-mail acima e clique de novo em "Esqueci a senha".');
    const { error } = await Nuvem.sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
    msg(error ? 'Não foi possível enviar: ' + error.message : 'Enviamos um link para o seu e-mail para criar uma nova senha.', !error);
  });

  $('#login-nuvem').addEventListener('submit', async e => {
    e.preventDefault();
    const email = $('#lg-email').value.trim();
    const senha = $('#lg-senha').value;
    $('#lg-botao').disabled = true;
    msg(criando ? 'Criando conta…' : 'Entrando…', true);
    try {
      if (criando) {
        if (senha.length < 10 || !/[A-Za-z]/.test(senha) || !/\d/.test(senha)) {
          return msg('Use uma senha forte com pelo menos 10 caracteres, contendo letras e números.');
        }
        const { data, error } = await Nuvem.sb.auth.signUp({
          email,
          password: senha,
          options: { data: { nome: $('#lg-nome').value.trim() }, emailRedirectTo: location.origin + location.pathname }
        });
        if (error) throw error;
        if (!data.session) {
          $('#lg-trocar').click();
          $('#lg-nome').value = '';
          return msg(`Conta criada! Enviamos um link de confirmação para ${email}. Clique nele (veja também o spam) e depois entre aqui com a sua senha.`, true);
        }
      } else {
        const { error } = await Nuvem.sb.auth.signInWithPassword({ email, password: senha });
        if (error) throw error;
      }
      msg('');
      await entrarNuvem();
    } catch (err) {
      msg(/invalid login/i.test(err.message) ? 'E-mail ou senha incorretos.'
        : /not confirmed/i.test(err.message) ? 'Confirme o seu e-mail antes de entrar (veja a caixa de entrada e o spam).'
        : /already registered/i.test(err.message) ? 'Este e-mail já tem conta. Use "Entrar" ou "Esqueci a senha".'
        : err.message);
    } finally {
      $('#lg-botao').disabled = false;
    }
  });
}

export function initSessaoNuvem() {
  window.addEventListener('nuvem-recarregar', recarregarNuvem);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && Nuvem.ativa && Nuvem.idadeMin() > 2 && !$('#dlg').open) {
      recarregarNuvem();
    }
  });

  if (!Nuvem.ativa) return;

  // Timeout de inatividade (30 min, LGPD)
  const LIMITE = 30 * 60 * 1000;
  let ultimo = Date.now();
  ['click', 'keydown', 'pointermove', 'scroll', 'touchstart'].forEach(ev => {
    window.addEventListener(ev, () => { ultimo = Date.now(); }, { passive: true, capture: true });
  });
  setInterval(async () => {
    if (!store.usuario || Date.now() - ultimo < LIMITE) return;
    ultimo = Date.now();
    document.querySelectorAll('dialog[open]').forEach(d => d.close());
    await sair();
    alert('Por segurança, a sessão foi encerrada depois de 30 minutos sem uso. Entre de novo para continuar.');
  }, 60 * 1000);

  // Recuperação de senha
  Nuvem.sb.auth.onAuthStateChange(async ev => {
    if (ev !== 'PASSWORD_RECOVERY') return;
    const nova = prompt('Digite a nova senha (mínimo 10 caracteres, com letras e números):');
    if (!nova || nova.length < 10 || !/[A-Za-z]/.test(nova) || !/\d/.test(nova)) {
      return alert('Senha não alterada: use pelo menos 10 caracteres com letras e números.');
    }
    const { error } = await Nuvem.sb.auth.updateUser({ password: nova });
    alert(error ? 'Não foi possível trocar a senha: ' + error.message : 'Senha alterada!');
  });
}

registrarAcoes({
  entrar: el => entrar(el.dataset.perfil),
  sair: () => sair()
});
