# BPM — Baía na Palma da Mão

> Portal cívico digital de utilidade pública para aproximar cidadãos e serviços municipais de Baía da Traição, Paraíba.

![Status](https://img.shields.io/badge/status-prot%C3%B3tipo%20funcional-blue)
![Versão](https://img.shields.io/badge/vers%C3%A3o-v12.0.0%20(Atlas%20C%C3%ADvico%20Costeiro)-informational)
![Stack](https://img.shields.io/badge/stack-HTML5%20%7C%20CSS3%20%7C%20JavaScript%20Vanilla-orange)
![Backend](https://img.shields.io/badge/persist%C3%AAncia-localStorage-lightgrey)

O **BPM — Baía na Palma da Mão** é um protótipo funcional de plataforma cívica desenvolvido em HTML5, CSS3 e JavaScript Vanilla para centralizar informações de utilidade pública, avisos essenciais, serviços municipais e participação comunitária em uma interface responsiva, acessível e leve.

Na versão **v12.0.0 (Atlas Cívico Costeiro)** (com schema de dados `schemaVersion: 6`), o projeto recebeu auditoria técnica completa: persistência transacional com rollback automático em falhas de gravação, restauração atômica de backup, registro dinâmico de módulos dirigido por manifesto, adaptação cromática completa da barra lateral e do banner para cada paleta escolhida, área ampliada e animada por padrão para as ondas da maré e suíte ampliada de testes unitários, DOM e HTTP.

---

## Funcionalidades preservadas e estabilizadas

### Página inicial — Atlas Cívico Costeiro
Organizada em ordem de utilidade para o cidadão:
1. **Identificação do portal e contexto local** (`Baía da Traição · PB`), com indicação transparente e persistente de ambiente demonstrativo/fictício quando `seed-demo` está ativo.
2. **Avisos urgentes e alterações críticas** (exibidos condicionalmente quando há avisos urgentes ativos ou unidades de saúde em outro ponto/fechadas).
3. **Acesso rápido** para as abas do módulo Informações e Serviços e para Chamados Comunitários.
4. **Destaques ativos e anúncios de água e energia** (com histórico de avisos encerrados em `<details>`).
5. **Situação ilustrativa da maré**, com controle de estágios (`Calma`, `Moderada`, `Chuva`, `Tempestade`), faixa dedicada de visualização das ondas no card (`.tide-wave-horizon`), Canvas animado por padrão com controle explícito em **Personalizar** e aviso de leitura manual/ilustrativa.
6. **Demandas em destaque e chamados resolvidos**, com votação comunitária e protocolo monoespaçado.
7. **Chamada para participação cidadã** (abertura e consulta de chamados).

### Informações e Serviços (registro dinâmico por manifesto)
Controlado dinamicamente por `config/addons-manifest.json` (com fallback seguro em `file://`) e `src/addons/informacoes-servicos/addon.json`:
- **Descoberta e preservação de módulos:** `loadAddonManifest()` reconcilia novos módulos válidos declarados no manifesto, preserva módulos customizados no estado e disponibiliza rotas `addon:<id>` com ativação/desativação/remoção no painel Admin.
- **Saúde & Unidades:** situação das unidades, filtro por status, horários e alerta de local alternativo.
- **Ações Comunitárias:** mutirões, campanhas e ações com validade e histórico encerrado.
- **Eventos & Prefeitura:** agenda, eventos, expediente e comunicados.
- **Serviços & Contatos:** coleta de lixo, atendimento presencial e contatos municipais oficiais (além do rodapé fixo com telefones nacionais de emergência `190`, `192`, `193` e `199`).

### Chamados comunitários e integridade transacional
- Abertura via modal acessível com validação de campos e geração de protocolo sequencial (`BPM-101`, `BPM-102`...).
- Fluxo **Aberto → Em andamento → Resolvido** com histórico de atualizações e retorno da equipe.
- Apoio/votação comunitária (`bpm_chamados_votes_v10`), ordenação por data ou popularidade (`bpm_chamados_sort_v10`) e busca em tempo real sem perda de foco no campo.
- **Persistência transacional:** mutações em estado e votos validam a gravação no `localStorage`, executam rollback em memória caso ocorra erro (`QuotaExceededError`/bloqueio) e nunca exibem toast de sucesso falso.

### Administração demonstrativa
- Gestão de unidades de saúde (criação, edição e status rápido), ações comunitárias, eventos, coleta, atendimentos presenciais, contatos, anúncios, chamados e ativação/remoção de addons registrados.
- Atualização manual da leitura ilustrativa da maré.
- **Backup atômico JSON:** exportação e importação (limite de 5 MB) com snapshot e rollback conjunto de `bpm_state_v6`, `bpm_chamados_votes_v10` e `bpm_chamados_sort_v10` se qualquer gravação falhar.

> **Atenção:** a autenticação administrativa atual (`admin` / `bpm123`) funciona exclusivamente no navegador para fins de demonstração. Ela não oferece segurança para uso em produção pública.

### Personalização e acessibilidade
- Temas **Claro**, **Papel** e **Noturno**; fundos **Costeiro**, **Grade técnica** e **Liso**.
- 5 paletas de acento (`Floresta`, `Oceano`, `Âmbar`, `Coral`, `Índigo`) + seletor livre de cor personalizada que adaptam simultaneamente acentos, barra lateral, banner institucional, navegação móvel e banda de participação com contraste verificado (`--nav-bg`, `--nav-bg-alt`, `--accent-contrast`).
- Contorno **Forte** ou **Suave**, animação gráfica da maré (ativada por padrão) e rolagem suave configuráveis.
- Navegação inferior dedicada em telas móveis (`<= 760px`), suporte completo a teclado em abas ARIA (`ArrowLeft`, `ArrowRight`, `Home`, `End`) e modais com gerenciamento/retorno de foco e `Escape`.

---

## Tecnologias e estrutura do projeto

- **Frontend:** HTML5, CSS3 (tokens centralizados sem frameworks) e JavaScript Vanilla (objetos globais `BPM_DEMO_SEED`, `BPMDataService`, `BPMTideCanvas`).
- **Servidor estático (runtime Node/Express):** `server.js` servindo `public/`, `src/` e `config/` na porta `3000` (padrão `npm`), com `bun.lock` opcional apenas para compatibilidade de ambiente.
- **Persistência:** `localStorage` (`bpm_state_v6`, `SCHEMA_VERSION = 6`, com migração automática de `bpm_state_v5` e `bpm_state_v4`, além das chaves `bpm_chamados_votes_v10` e `bpm_chamados_sort_v10`).
- **Testes automatizados:** Node Test Runner (`tests/regression.test.mjs`) cobrindo camada de dados, rollback transacional/atômico, registro dinâmico de addons, fluxos interativos em DOM simulado e entrega HTTP real pelo Express.

```text
.
├── config/
│   └── addons-manifest.json
├── docs/
│   └── README-v11.md          # Arquivo histórico (v10/v11)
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
- **Arquivo local (`file://`):** também é possível abrir `public/index.html` diretamente no navegador (os caminhos relativos `../src/...` e o manifesto fallback funcionam em ambos os modos).

### Verificação de sintaxe, build e testes automatizados
```bash
npm run lint
npm test
npm run build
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
