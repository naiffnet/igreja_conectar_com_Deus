# Igreja Conectar com Deus — Site + Sistema de Gestão (protótipo)

## Arquivos
- `index.html`: site público (cultos, novos conectados, ministérios, GCs, escola, vídeos, oração, contribua, contato)
- `erp/index.html`: sistema de gestão (botão "Área do Membro" no site)
- `assets/`: logo, estilos e scripts do site; `assets/dados.js` é compartilhado com o ERP
- `docs/PESQUISA-E-ESCOPO.md`: pesquisa (modelo Gateway Church), dados levantados da Conectar e escopo do ERP

## Como abrir
Na pasta do projeto, rode:

```powershell
npx --yes http-server -p 8080 -c-1
```

Depois acesse http://localhost:8080 (site) e http://localhost:8080/erp/ (sistema).

## Importante (protótipo)
- Os dados do sistema ficam salvos **somente no navegador** de quem usa (localStorage). Use *Configurações → Baixar backup*.
- O login é de demonstração (escolha de perfil, sem senha). A versão online precisa de login real e banco de dados na nuvem (ver `docs/PESQUISA-E-ESCOPO.md`, seção 4).
- Itens marcados em amarelo no site ("a confirmar") aguardam informações da igreja.
