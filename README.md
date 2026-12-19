# Igreja Conectar com Deus — Site + Sistema de Gestão

Aplicação web estática (zero-build, ES Modules nativos e CSS em camadas `@layer`) preparada para GitHub Pages, com site público e sistema de gestão (ERP) integrados ao Supabase ou em modo demonstração local.

## Estrutura modular
- `index.html`, `cidade.html`, `404.html`, `qr-live.html` e páginas institucionais (`credo.html`, `estatuto.html`, `historia.html`, `privacidade.html`, `expedicao.html`, `faixas-etarias.html`, `faixa-*.html`)
- `assets/site.css` + `assets/css/` (`tokens.css`, `base.css`, `nav.css`, `dialogs.css`, `sections.css`, `pages.css`, `cidade.css`, `qr-live.css`)
- `assets/js/shared/`: camada compartilhada entre site e ERP (`config.js`, `dados.js`, `utils.js`, `redes.js`, `dialog.js`, `supabase-rpc.js`)
- `assets/js/site/`: módulos do site público (`home.js`, `menu.js`, `escolha.js`, `qr.js`, `qr-live.js` e `cidade/`)
- `erp/index.html`, `erp/config.js`, `erp/erp.css` + `erp/css/`
- `erp/js/core/`: núcleo do ERP (`nuvem.js`, `state.js`, `filiais-state.js`, `ui.js`, `imprimir.js`, `seed.js`, `router.js`, `auth.js`)
- `erp/js/modules/`: módulos de domínio (`painel.js`, `familias.js`, `gcs.js`, `trilha.js`, `visitantes.js`, `kids.js`, `expedicao.js`, `escalas.js`, `agenda.js`, `financeiro.js`, `secretaria.js`, `eventos.js`, `listas.js`, `paginas.js`, `filiais.js`, `acervo-base.js`, `acervo.js`, `lgpd.js`, `config.js`, `registry.js`) e entrypoint `erp/js/main.js`
- `docs/PESQUISA-E-ESCOPO.md`: pesquisa, levantamento e escopo do ERP

## Como abrir localmente
Como o projeto usa ES Modules nativos (`<script type="module">`), abra sempre via servidor HTTP local (não via `file://`):

```powershell
npx --yes http-server -p 8080 -c-1
```

Depois acesse `http://localhost:8080` (site) e `http://localhost:8080/erp/` (sistema).

## Importante
- Com `erp/config.js` configurado, o ERP conecta ao Supabase (Auth + banco + Storage). Sem configuração, funciona em modo demonstração local (`localStorage`), com opção de backup JSON em *Configurações → Baixar backup*.
- Itens marcados em amarelo no site ("a confirmar") aguardam informações da igreja.
