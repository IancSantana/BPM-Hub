> **Arquivo histórico (v10 / v11):** esta documentação registra a evolução anterior dos Ciclos 1–3 (`schemaVersion: 6`). Para a versão atual (**v12.0.0**), consulte o [`README.md`](../README.md) na raiz do repositório.

# BPM — Baía na Palma da Mão (v10 / v11 — Histórico)

Protótipo modular de utilidade pública para Baía da Traição — PB, consolidando os **Ciclos 1, 2 e 3** (central viva de serviços, confiabilidade de dados/fluxo de chamados e acabamento de acessibilidade/desempenho).

Esta entrega histórica mantém a estrutura HTML/CSS/JavaScript sem build step e adiciona correções de UX, validação de backup e proteção contra exibição automática de dados demo antigos. O schema de persistência permanece na versão 6.

## Revisão v9

* O rodapé nacional de emergência é montado a partir de `servicesData.contatos`. Os quatro números nacionais predefinidos também existem no estado limpo e não podem ser removidos pelo formulário do Admin.
* A página pública não mostra contatos sem telefone, contatos não oficiais nem instruções internas de configuração. Telefones de emergência ficam no rodapé; contatos municipais publicados ficam na aba de serviços.
* A importação aceita apenas backups BPM com versão suportada, rejeita coleções malformadas e arquivos acima de 5 MB, não restaura a sessão Admin e pede confirmação antes de substituir o estado local.
* A sessão Admin não é recuperada após recarregar a página. A autenticação `admin` / `bpm123` continua sendo apenas uma conveniência de demonstração no JavaScript público; não protege dados e não deve ser usada em produção.
* Se o seed for removido e o navegador ainda guardar estado marcado como demo, o app bloqueia a exibição automática e permite exportar uma cópia, limpar os dados com confirmação ou continuar conscientemente na sessão atual.
* A animação JavaScript da maré respeita `prefers-reduced-motion` e acompanha mudanças dessa preferência. O menu móvel e os diálogos também controlam foco/teclado.
* A tela costeira mostra quando não há leitura cadastrada e identifica o estágio como informado manualmente. A animação é ilustrativa; a versão v9 não consulta serviço meteorológico nem fornece dados oficiais em tempo real.
* A importação residual de Newsreader foi removida. Cinco prioridades redundantes do bloco visual v8 foram eliminadas; permanecem regras de prioridade usadas para estados ocultos e movimento reduzido.

## O que mudou da v5 para a v6

### Ciclo 1 — Central **Informações e Serviços**
* Removidos os módulos estáticos soltos (`addons-map-baia`, `telefones-uteis`, `guia-praias` e o antigo `saude-postos`).
* Novo módulo unificado **Informações e Serviços** com 4 abas internas:
  1. **Saúde & Unidades** — status claro (*Aberto*, *Em outro ponto*, *Apenas urgência*, *Fechado*) com endereço provisório destacado quando redirecionado e filtro por status.
  2. **Ações Comunitárias** — mutirões e campanhas (ex.: vacinação de cães e gatos, documentação) com data, horário, local, público-alvo e o que levar.
  3. **Eventos & Prefeitura** — agenda oficial, audiências e avisos de expediente.
  4. **Serviços & Contatos** — coleta de lixo, horários presenciais e telefones úteis/emergência (números nacionais reais `190`, `192`, `193`, `199`).
* Na **Início**, um painel puxa automaticamente até **3 destaques ativos** (com botão direto para abrir tudo) e desaparece completamente se o módulo for desativado no Admin.

### Ciclo 2 — Dados confiáveis, Chamados e Feedback visual
* Carimbos `criadoEm` / `atualizadoEm` e validade (`validoAte`) em anúncios, ações, eventos, status de UBS e maré.
* Itens vencidos saem automaticamente da tela **Início** e ficam recolhidos em **Histórico / Encerrados**.
* Ciclo de vida completo de **Chamados**: *Aberto* → *Em andamento* → *Resolvido*, com retorno da equipe (`respostaEquipe`), linha do tempo (`historico[]`), busca, filtros e sequência de protocolo protegida (`nextTicketSeq`).
* Notificações discretas (**toast**) e modal de confirmação próprio no lugar de `alert()` / `confirm()`.
* Camada isolada `assets/js/data-service.js` com `schemaVersion: 6`, **migração automática** a partir de `bpm_state_v5`, exportação e importação de **backup JSON**.

### Ciclo 3 — Desempenho, Acessibilidade e Limpeza para Produção
* Novo controlador `assets/js/tide-canvas.js` com `ResizeObserver`, pausa automática ao ocultar a aba (`visibilitychange`), chuva escalada conforme largura da tela e respeito inicial a `prefers-reduced-motion`.
* Correção de contraste automático (`--accent-contrast` e `--accent-dark`) para todas as paletas (incluindo tema Noturno e seletor livre de cor), amostras visuais nas opções de cor e reforço de legibilidade no estágio *Tempestade*.
* Modais com `role="dialog"` / `role="alertdialog"`, fechamento via `Escape`, retorno de foco, `aria-expanded`, `aria-pressed`, `aria-selected`, região `aria-live="polite"`, áreas de toque ampliadas no celular e ortografia acentuada em todo o app.
* Separação completa de dados mockados e acesso de teste em `data/seed-demo.js` / `data/seed-demo.json`.

## Estrutura de pastas

```text
bpm-baia-na-palma-da-mao/
├── index.html
├── README.md
├── assets/
│   ├── css/styles.css
│   └── js/
│       ├── data-service.js
│       ├── tide-canvas.js
│       └── app.js
├── addons/
│   └── informacoes-servicos/addon.json
└── data/
    ├── addons-manifest.json
    ├── seed-demo.json
    └── seed-demo.js
```

## Modo de demonstração vs. modo produção

* **Modo demonstração (padrão local):** mantenha `<script src="data/seed-demo.js"></script>` em `index.html`. Ele carrega exemplos locais (inclusive itens vencidos para testar o histórico) e permite entrar no **Admin** com:
  * Usuário: `admin`
  * Senha: `bpm123`
* **Modo produção limpo:** remova a tag `<script src="data/seed-demo.js"></script>` de `index.html` e exclua `data/seed-demo.js` / `data/seed-demo.json`. Nenhum dado fictício nem credencial fixa permanece no código principal.

## Checklist de pré-produção (antes do Ciclo 4)

* [ ] Remover `data/seed-demo.js` e `data/seed-demo.json`.
* [ ] Preencher os telefones municipais oficiais (Ouvidoria, Prefeitura, CRAS, Conselho Tutelar) no Admin.
* [ ] Validar e atualizar os dias/horários reais de coleta de lixo por bairro e aldeia.
* [ ] Confirmar lista real de UBS e horários vigentes.
* [ ] Conectar o `data-service.js` ao back-end REST, autenticação segura e Service Worker/PWA offline (**Ciclo 4**).

## Atualizações v10

* **Apoio (upvote) nos chamados:** cidadãos podem apoiar ou remover apoio em cada chamado diretamente na lista (`▲ Apoiar` / `▲ Apoiado (N)`), com estado `aria-pressed`, feedback por toast e persistência local (`bpm_chamados_votes_v10`).
* **Ordenação por popularidade:** barra de filtros de chamados agora inclui o seletor `Ordenar por: Mais recentes / Popularidade (votos)` com preferência salva localmente (`bpm_chamados_sort_v10`).
* **Acessibilidade em abas ARIA:** todos os conjuntos `role="tablist"` (Informações & Serviços e Painel Administrativo) agora implementam *roving tabindex* e navegação por teclado com `ArrowLeft`, `ArrowRight`, `Home` e `End`.
* **Relevo visual e suporte a temas:** aplicados refinamentos de profundidade, hover e contraste nos cards de chamados, seletores e superfícies, compatíveis com os temas Claro, Papel e Noturno sem interferir no canvas de maré do card de destaque.
* **Versão do schema:** permanece **v6** para total compatibilidade com backups existentes (v4–v6).
