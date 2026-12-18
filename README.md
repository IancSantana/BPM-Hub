# BPM — Baía na Palma da Mão

> Portal cívico digital de utilidade pública para aproximar cidadãos e serviços municipais de Baía da Traição, Paraíba.

![Status](https://img.shields.io/badge/status-prot%C3%B3tipo%20funcional-blue)
![Versão](https://img.shields.io/badge/vers%C3%A3o-v12%20(Atlas%20C%C3%ADvico%20Costeiro)-informational)
![Stack](https://img.shields.io/badge/stack-HTML5%20%7C%20CSS3%20%7C%20JavaScript%20Vanilla-orange)
![Backend](https://img.shields.io/badge/persist%C3%AAncia-localStorage-lightgrey)

O **BPM — Baía na Palma da Mão** é um protótipo funcional de plataforma cívica desenvolvido em HTML5, CSS3 e JavaScript Vanilla para centralizar informações de utilidade pública, avisos essenciais, serviços municipais e participação comunitária em uma interface responsiva, acessível e leve.

Na versão **v12 (Atlas Cívico Costeiro)**, o projeto passou por auditoria técnica, estabilização da camada de dados e interface, testes automatizados de regressão e redesign completo da identidade visual e da arquitetura da página inicial, mantendo integralmente o escopo e os contratos do sistema.

---

## Funcionalidades preservadas e estabilizadas

### Página inicial — Atlas Cívico Costeiro
Organizada em ordem de utilidade para o cidadão:
1. **Identificação do portal e contexto local** (`Baía da Traição · PB`), com indicação transparente de ambiente demonstrativo/local.
2. **Avisos urgentes e alterações críticas** (exibidos condicionalmente quando há avisos urgentes ativos ou unidades de saúde em outro ponto/fechadas).
3. **Acesso rápido** para as abas do módulo Informações e Serviços e para Chamados Comunitários.
4. **Destaques ativos e anúncios de água e energia** (com histórico de avisos encerrados em `<details>`).
5. **Situação ilustrativa da maré**, com controle de estágios (`Calma`, `Moderada`, `Chuva`, `Tempestade`), Canvas animado com suporte a `prefers-reduced-motion` e aviso explícito de leitura manual/ilustrativa.
6. **Demandas em destaque e chamados resolvidos**, com votação comunitária e protocolo monoespaçado.
7. **Chamada para participação cidadã** (abertura e consulta de chamados).

### Informações e Serviços (módulo configurável)
Controlado por `config/addons-manifest.json` e `src/addons/informacoes-servicos/addon.json`:
- **Saúde & Unidades:** situação das unidades, filtro por status, horários e alerta de local alternativo.
- **Ações Comunitárias:** mutirões, campanhas e ações com validade e histórico encerrado.
- **Eventos & Prefeitura:** agenda, eventos, expediente e comunicados.
- **Serviços & Contatos:** coleta de lixo, atendimento presencial e contatos municipais oficiais (além do rodapé fixo com telefones nacionais de emergência `190`, `192`, `193` e `199`).

### Chamados comunitários
- Abertura via modal acessível com validação de campos e geração de protocolo sequencial (`BPM-101`, `BPM-102`...).
- Fluxo **Aberto → Em andamento → Resolvido** com histórico de atualizações e retorno da equipe.
- Apoio/votação comunitária (`bpm_chamados_votes_v10`), ordenação por data ou popularidade (`bpm_chamados_sort_v10`) e busca em tempo real sem perda de foco no campo.

### Administração demonstrativa
- Gestão de unidades de saúde (incluindo criação, edição e status rápido), ações comunitárias, eventos, coleta, atendimentos presenciais, contatos, anúncios, chamados e ativação/remoção do módulo de serviços.
- Atualização manual da leitura ilustrativa da maré.
- Exportação e importação de backup JSON (limite de 5 MB, preservando também votos e ordenação auxiliares).

> **Atenção:** a autenticação administrativa atual (`admin` / `bpm123`) funciona exclusivamente no navegador para fins de demonstração. Ela não oferece segurança para uso em produção pública.

### Personalização e acessibilidade
- Temas **Claro**, **Papel** e **Noturno**; fundos **Costeiro**, **Grade técnica** e **Liso**.
- 5 paletas de acento + seletor de cor personalizada com cálculo automático de contraste (`--accent-contrast`).
- Contorno **Forte** ou **Suave**, animação da maré e rolagem suave configuráveis.
- Navegação inferior dedicada em telas móveis (`<= 760px`), suporte completo a teclado em abas ARIA (`ArrowLeft`, `ArrowRight`, `Home`, `End`) e modais com gerenciamento/retorno de foco e `Escape`.

---

## Tecnologias e estrutura do projeto

- **Frontend:** HTML5, CSS3 (tokens centralizados sem frameworks) e JavaScript Vanilla (objetos globais `BPM_DEMO_SEED`, `BPMDataService`, `BPMTideCanvas`).
- **Servidor estático (runtime Node/Express):** `server.js` servindo `public/`, `src/` e `config/` na porta `3000`.
- **Persistência:** `localStorage` (`bpm_state_v6`, `SCHEMA_VERSION = 6`, com migração automática de `bpm_state_v5` e `bpm_state_v4`, além das chaves `bpm_chamados_votes_v10` e `bpm_chamados_sort_v10`).
- **Testes automatizados:** Node Test Runner (`tests/regression.test.mjs`).

```text
.
├── config/
│   └── addons-manifest.json
├── docs/
│   └── README-v11.md
├── public/
│   └── index.html
├── src/
│   ├── addons/
│   │   └── informacoes-servicos/
│   │       └── addon.json
│   ├── assets/
│   │   ├── css/
│   │   │   └── styles.css
│   │   └── js/
│   │       ├── app.js
│   │       ├── data-service.js
│   │       └── tide-canvas.js
│   └── data/
│       ├── seed-demo.js
│       └── seed-demo.json
├── tests/
│   └── regression.test.mjs
├── package.json
├── server.js
├── LICENSE
└── README.md
```

---

## Como executar e validar

### Opção 1 — Executar com servidor Node/Express (recomendado)
```bash
npm install
npm run dev
```
Acesse `http://localhost:3000`.

### Opção 2 — Abrir no VS Code (arquivo local ou Live Server)
- **Live Server:** abra a pasta raiz do repositório no VS Code e inicie o Live Server em `public/index.html`.
- **Arquivo local (`file://`):** também é possível abrir `public/index.html` diretamente no navegador (os caminhos relativos `../src/...` funcionam em ambos os modos).

### Verificação de sintaxe e testes de regressão
```bash
npm run lint
node --test --test-reporter=spec tests/regression.test.mjs
```

---

## Acesso demonstrativo

| Campo | Credencial |
|---|---|
| Usuário | `admin` |
| Senha | `bpm123` |

Essas credenciais são públicas no código-fonte de demonstração e não devem ser utilizadas em ambiente de produção.

---

## Dados, privacidade e limitações

Esta versão é um **protótipo frontend** com persistência no `localStorage` do navegador:
- Os dados pertencem apenas ao navegador e à origem atual; não há sincronização entre usuários ou dispositivos.
- Não há backend, banco de dados centralizado, envio real de ocorrências à prefeitura nem autenticação segura no servidor.
- Limpar os dados do navegador apaga alterações locais sem backup exportado.
- A representação da maré é **manual e ilustrativa**, sem integração com fontes meteorológicas ou oceanográficas oficiais. **Não utilize para decisões de navegação ou segurança marítima.**

---

## Licença

Distribuído sob a licença **MIT**. Consulte o arquivo [`LICENSE`](./LICENSE) para detalhes.
