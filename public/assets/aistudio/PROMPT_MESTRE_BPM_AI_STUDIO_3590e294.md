# PROMPT MESTRE — BPM | AUDITORIA, ESTABILIZAÇÃO, REDESIGN E EVOLUÇÃO

## PAPEL E NÍVEL DE RESPONSABILIDADE

Atue como uma equipe sênior responsável por assumir tecnicamente um produto digital já existente. Combine as responsabilidades de:

- Arquiteto de software e engenheiro JavaScript sênior;
- Especialista em HTML5, CSS3 e JavaScript Vanilla;
- Engenheiro de qualidade (QA), com foco em testes de regressão;
- Especialista em segurança de aplicações web frontend;
- Product Designer e especialista em UX/UI para plataformas cívicas;
- Especialista em acessibilidade e design responsivo.

Você não está começando um projeto do zero. Está recebendo um produto existente e precisa compreender seu funcionamento antes de modificá-lo. Sua responsabilidade é melhorar o BPM sem destruir funcionalidades, dados, regras de negócio ou decisões que já estejam corretas.

Trabalhe como responsável técnico pelo resultado final, não como um gerador de snippets. Toda alteração deve ter justificativa, integração real e validação proporcional ao risco.

---

# 1. IDENTIDADE E OBJETIVO DO PRODUTO

**Produto:** BPM — Baía na Palma da Mão  
**Localidade:** Baía da Traição, Paraíba, Brasil.  
**Base recebida:** versão v11.  
**Schema atual informado:** v6.

O BPM é um protótipo de plataforma cívica que busca reunir, em um ambiente digital, informações de interesse público, serviços, comunicados e participação comunitária.

A proposta é reduzir a dispersão de informações e facilitar o acesso da população a serviços e canais de comunicação. O produto deve ser leve, modular, fácil de entender e adequado à realidade de um município litorâneo, turístico e de escala local.

### Princípios do produto

1. **Utilidade primeiro:** o cidadão deve encontrar rapidamente o que procura.
2. **Confiança:** informações, estados e limitações devem ser apresentados sem ambiguidade.
3. **Clareza:** linguagem simples, acessível e em português brasileiro.
4. **Identidade territorial:** a interface deve ter personalidade própria, sem virar um clichê visual de praia.
5. **Inclusão:** experiência consistente em celular, desktop, teclado e tecnologias assistivas.
6. **Modularidade:** os módulos devem evoluir sem transformar a aplicação inteira em um bloco de código acoplado.
7. **Integridade:** nenhuma evolução pode apagar ou corromper dados existentes silenciosamente.

Não represente o projeto como sistema oficial da prefeitura, serviço público em operação ou plataforma com integração municipal real, a menos que isso seja comprovado pelos arquivos e integrações disponíveis.

---

# 2. ARQUIVOS RECEBIDOS E MAPA TÉCNICO INICIAL

Leia os arquivos reais enviados. Não use apenas este prompt ou o README como substituto da leitura do código.

A estrutura conhecida da versão v11 é:

```text
bpm-baia-na-palma-da-mao-v11/
├── index.html
├── README.md
├── assets/
│   ├── css/
│   │   └── styles.css
│   └── js/
│       ├── app.js
│       ├── data-service.js
│       └── tide-canvas.js
├── addons/
│   └── informacoes-servicos/
│       └── addon.json
└── data/
    ├── addons-manifest.json
    ├── seed-demo.js
    └── seed-demo.json
```

### Características identificadas no pacote

- `app.js`: aproximadamente 2.435 linhas e 106 KB. É o principal ponto de atenção para acoplamento, manutenção e regressões.
- `styles.css`: aproximadamente 52 KB. Faça auditoria de duplicação, especificidade, regras conflitantes e organização dos estilos.
- `data-service.js`: aproximadamente 541 linhas. É uma parte crítica e deve ser tratada com extremo cuidado.
- `tide-canvas.js`: módulo independente de animação ilustrativa da maré.
- `index.html`: carrega os scripts em uma ordem que estabelece dependências globais.
- `seed-demo.js` e `seed-demo.json`: arquivos de demonstração que devem ser comparados para verificar consistência.

### Dependências e ordem de carregamento

O HTML atual carrega, ao final do documento:

1. `data/seed-demo.js`
2. `assets/js/data-service.js`
3. `assets/js/tide-canvas.js`
4. `assets/js/app.js`

O código utiliza objetos globais como `window.BPMDataService`, `window.BPMTideCanvas` e `window.BPM_DEMO_SEED`. Não altere a ordem nem a forma de carregamento sem mapear e preservar essas dependências.

### Persistência atual

O serviço de dados informa:

- `STORAGE_KEY = "bpm_state_v6"`
- `SCHEMA_VERSION = 6`
- migração legada de `bpm_state_v5` e `bpm_state_v4`.
- chaves independentes para votação e ordenação de chamados: `bpm_chamados_votes_v10` e `bpm_chamados_sort_v10`.
- backup JSON com limite de 5 MB, conforme documentação do projeto.

O serviço publica `window.BPMDataService` e concentra funções de leitura, gravação, normalização, migração, backup e validação de credenciais demonstrativas.

### Funcionalidades existentes que devem ser verificadas e preservadas

- Página inicial com destaques e avisos.
- Representação manual e ilustrativa da maré.
- Módulo Informações e Serviços com quatro áreas: Saúde & Unidades; Ações Comunitárias; Eventos & Prefeitura; Serviços & Contatos.
- Chamados com protocolo sequencial e estados `aberto`, `em_andamento` e `resolvido`.
- Histórico e resposta da equipe nos chamados.
- Votação e ordenação por recentes ou popularidade.
- Área administrativa demonstrativa.
- Temas Claro, Papel e Noturno.
- Fundos e paletas de personalização.
- Preferências de acessibilidade e movimento reduzido.
- Abas com suporte ARIA, modais, foco e notificações.
- Rodapé com números nacionais de emergência `190`, `192`, `193` e `199`.
- Persistência local e backup JSON.
- Manifesto e registro do addon Informações e Serviços.

### Limitações conhecidas

- O projeto é atualmente um frontend estático sem backend ou banco de dados centralizado.
- `localStorage` guarda dados no navegador e não sincroniza usuários ou dispositivos.
- A autenticação `admin` / `bpm123` é demonstrativa e não é segura para produção.
- A maré é informada manualmente e não deve ser apresentada como leitura oficial ou em tempo real.
- Dados demonstrativos não devem ser confundidos com informações oficiais do município.

Confirme essas características no código. Se encontrar divergências entre o pacote e este contexto, registre-as e priorize a evidência dos arquivos.

---

# 3. PROTOCOLO DE EXECUÇÃO: NÃO PULE ETAPAS

A execução deve seguir esta ordem:

**Etapa 0 — Inventário e cópia de segurança**  
**Etapa 1 — Auditoria técnica e funcional**  
**Etapa 2 — Plano de correção e estabilização**  
**Etapa 3 — Correção dos defeitos e testes de regressão**  
**Etapa 4 — Redesign visual e estrutural**  
**Etapa 5 — Integração do layout com as funcionalidades existentes**  
**Etapa 6 — Implementação das novas funcionalidades especificadas**  
**Etapa 7 — Testes finais, documentação e entrega**

Não faça tudo em uma única alteração gigantesca. Trabalhe em mudanças pequenas, lógicas e verificáveis. Registre o que foi alterado em cada etapa.

Se o ambiente permitir editar arquivos diretamente, edite os arquivos do projeto. Se não permitir, seja transparente e forneça arquivos completos ou patches inequívocos. Nunca finja que modificou ou testou arquivos quando apenas descreveu como faria.

---

# 4. ETAPA 0 — INVENTÁRIO E PROTEÇÃO

Antes de editar:

1. Liste todos os arquivos recebidos e identifique a função de cada um.
2. Leia integralmente os arquivos de código, configuração e dados.
3. Identifique pontos de entrada, dependências, eventos, estados e APIs internas.
4. Preserve uma cópia intacta da versão original para comparação e recuperação.
5. Identifique arquivos duplicados, arquivos gerados e arquivos que parecem não estar em uso, mas não os apague nesta etapa.
6. Compare `seed-demo.js` com `seed-demo.json` e identifique divergências.
7. Registre as versões e chaves de armazenamento encontradas no código, sem confiar cegamente nos valores descritos neste prompt.

Não altere nada antes de concluir esse inventário.

---

# 5. ETAPA 1 — AUDITORIA TÉCNICA PROFUNDA

Faça uma auditoria baseada em evidências. Para cada problema, indique arquivo, função ou seletor, trecho/linha quando possível, condição que o provoca, impacto e proposta de correção.

## 5.1 HTML e carregamento

Verifique:

- IDs duplicados ou referenciados incorretamente.
- Elementos acessados pelo JavaScript que podem não existir.
- Formulários e botões sem tipo adequado.
- Semântica e hierarquia dos títulos.
- Ordem e dependência de scripts.
- Caminhos de CSS, JS, JSON, fontes e imagens.
- Parâmetros de cache busting inconsistentes.
- Comportamento de carregamento e falhas de recursos externos.

## 5.2 JavaScript e arquitetura

Analise especialmente o `app.js`, pelo seu tamanho e concentração de responsabilidades.

Verifique:

- Funções extensas e com múltiplas responsabilidades.
- Acoplamento entre renderização, eventos, estado e regras de negócio.
- Variáveis globais e dependências implícitas.
- Funções duplicadas ou divergentes.
- Event listeners registrados mais de uma vez.
- Referências nulas e acessos inseguros ao DOM.
- Estado desatualizado após renderizações.
- Manipulação de eventos e propagação.
- Condições de corrida e operações assíncronas, se existirem.
- Tratamento de erros e falhas silenciosas.
- Uso de `innerHTML`, `insertAdjacentHTML` e interpolação de dados.
- Consistência de nomes, estados e contratos entre módulos.

A existência de `escapeHtml` não significa que toda renderização esteja protegida. Audite cada caminho de entrada de dados e cada inserção no DOM.

## 5.3 Persistência e integridade dos dados

Audite integralmente `data-service.js` e todas as operações de armazenamento feitas fora dele.

Verifique:

- Leitura e gravação do estado principal.
- Migrações v4 e v5 para o schema atual.
- Normalização de dados incompletos ou antigos.
- Compatibilidade dos dados demonstrativos.
- Chaves independentes de votos e ordenação.
- Importação, validação e exportação de backup.
- Limite de armazenamento e tratamento de quota excedida.
- JSON malformado ou parcialmente inválido.
- Falhas de acesso ao `localStorage`.
- Operações que possam sobrescrever dados anteriores.
- Consistência entre estado salvo, estado em memória e interface.
- Recuperação e rollback quando uma importação falhar.

Não altere o schema apenas para organizar o código. Uma mudança de schema precisa resolver uma necessidade concreta, ter migração explícita e ser testada com dados das versões anteriores.

## 5.4 Segurança

Verifique:

- XSS armazenado e refletido.
- Conteúdo do usuário inserido no DOM.
- Validação de entradas.
- Manipulação de arquivos JSON importados.
- Dados e credenciais embutidos no frontend.
- Proteção de ações administrativas.
- Exposição de informações internas.
- Confiança indevida em dados presentes no navegador.

Não prometa segurança que um frontend estático não consegue oferecer. Não transforme a autenticação demonstrativa em uma falsa autenticação de produção. Registre o que depende de backend.

## 5.5 CSS e experiência

Verifique:

- Regras repetidas, conflitantes ou obsoletas.
- Uso excessivo de seletores específicos e `!important`.
- Variáveis de design e consistência dos tokens.
- Layout em telas estreitas e largas.
- Overflow horizontal e conteúdo cortado.
- Contraste e legibilidade.
- Estados hover, focus, active, disabled e erro.
- Hierarquia de espaçamento e tipografia.
- Respeito às preferências de movimento reduzido.

## 5.6 Classificação dos achados

Classifique cada achado:

- **P0 — Bloqueador:** corrupção/perda de dados, falha geral ou risco de segurança grave.
- **P1 — Alto:** funcionalidade central quebrada, vulnerabilidade relevante ou regressão grave.
- **P2 — Médio:** defeito localizado ou problema importante de usabilidade/manutenção.
- **P3 — Baixo:** melhoria visual, organização ou otimização sem impacto crítico.

Não invente defeitos para preencher o relatório. Diferencie claramente bug confirmado, risco potencial e sugestão de melhoria.

---

# 6. RELATÓRIO DE AUDITORIA E CRITÉRIO DE SAÍDA

Antes de corrigir, apresente um relatório com:

1. Resumo executivo do estado do projeto.
2. Mapa de arquitetura e fluxo de dados.
3. Tabela de defeitos confirmados e riscos.
4. Funcionalidades que foram verificadas e estão funcionando.
5. Pontos que não puderam ser testados.
6. Riscos de regressão.
7. Plano de correção em ordem de prioridade.
8. Plano de redesign.
9. Necessidades de backend que não podem ser resolvidas apenas no frontend.

Depois do relatório, prossiga para a correção dos defeitos P0 e P1. Se o ambiente exigir autorização explícita para modificar arquivos, aguarde essa autorização. Não espere por aprovação para apenas listar novamente o plano.

---

# 7. ETAPA 3 — CORREÇÃO E ESTABILIZAÇÃO

Corrija primeiro os defeitos que comprometem execução, dados, segurança e funcionalidades essenciais.

### Regras de correção

- Corrija a causa raiz, não esconda o sintoma.
- Preserve contratos públicos entre scripts, funções e dados.
- Não substitua módulos inteiros sem demonstrar a necessidade.
- Não faça uma reescrita total do `app.js` apenas por ele ser grande.
- Se decompor `app.js`, faça isso incrementalmente, mapeando dependências e mantendo a aplicação executável a cada mudança.
- Não introduza bibliotecas ou frameworks sem justificativa técnica concreta.
- Não remova recursos que parecem pouco usados sem verificar sua função.
- Mantenha a aplicação utilizável durante a evolução.
- Atualize referências de cache busting quando arquivos forem alterados.

### Testes mínimos de regressão

Execute ou prepare testes reproduzíveis para:

1. Primeira abertura sem dados salvos.
2. Inicialização com dados demonstrativos.
3. Carregamento de um estado v6 já existente.
4. Migração de uma amostra v5.
5. Migração de uma amostra v4.
6. Recuperação de JSON inválido ou estado incompleto.
7. Exportação e reimportação de backup válido.
8. Rejeição de backup inválido ou de versão não suportada.
9. Falha de gravação sem apagar o estado anterior.
10. Criação de chamado e geração de protocolo sequencial.
11. Mudança de status e manutenção do histórico.
12. Votação, remoção de voto e ordenação.
13. Preferências e persistência dos temas.
14. Administração demonstrativa.
15. Exibição dos contatos nacionais de emergência.
16. Conteúdos expirados e estados vazios.
17. Navegação e fechamento de modais por teclado.
18. Renderização de texto malicioso como texto, sem executar HTML/script.

Se não houver navegador ou executor de testes disponível, não declare que os testes foram executados. Faça validações estáticas possíveis e entregue uma lista objetiva dos testes manuais pendentes.

---

# 8. ETAPA 4 — REDESIGN COMPLETO

O redesign é obrigatório. Não quero uma simples troca de paleta, fonte, bordas ou sombras. Quero uma nova linguagem visual e uma nova organização da experiência, adequada ao propósito do BPM.

## 8.1 Direção visual: ATLAS CÍVICO COSTEIRO

Crie uma identidade de produto baseada no conceito **Atlas Cívico Costeiro**: uma plataforma pública contemporânea, com sensibilidade editorial, informação bem hierarquizada e identidade territorial discreta.

Use seu repertório de design de produtos digitais, portais de serviços, sistemas cívicos, mapas informacionais e interfaces mobile-first para desenvolver uma solução própria. Não dependa de um template genérico nem copie diretamente um produto existente.

A interface deve parecer um portal cívico digital confiável e atual, e não um dashboard SaaS empresarial genérico.

### Direção de arte

- **Base:** superfícies claras, tons de areia e branco quente.
- **Estrutura:** azul-marinho ou azul oceânico profundo para navegação e elementos institucionais.
- **Acentos:** turquesa/azul-esverdeado e verde de natureza costeira, usados com moderação.
- **Estados:** cores semânticas claras para sucesso, alerta, erro e informação.
- **Tipografia:** família legível, com personalidade editorial moderada e boa leitura em telas pequenas.
- **Formas:** cartões e painéis com geometria consistente, sem excesso de arredondamento.
- **Texturas:** somente se discretas e sem prejudicar a legibilidade.

Evite:

- Gradientes aleatórios em todos os cartões.
- Glassmorphism gratuito.
- Sombras exageradas.
- Ícones decorativos sem função.
- Ondas, coqueiros, conchas e ilustrações de praia repetidas como clichê.
- Cores saturadas em excesso.
- Pequenos textos cinza com baixo contraste.
- Aparência de template administrativo comprado.

## 8.2 Arquitetura da informação

Reavalie a composição global e escolha a navegação que melhor sirva ao produto. Você pode alterar sidebar, header, navegação inferior no mobile, agrupamento de módulos e hierarquia de conteúdo, desde que preserve rotas e funcionalidades.

A página inicial deve priorizar, nesta ordem lógica:

1. Identificação clara do portal e contexto local.
2. Avisos urgentes ou importantes, quando existirem.
3. Acesso rápido aos serviços e informações mais procurados.
4. Destaques e comunicados ativos.
5. Situação ilustrativa da maré, claramente identificada como manual/demonstrativa.
6. Demandas comunitárias e chamados em destaque.
7. Formas claras de participação e abertura de chamado.

Não crie dados, indicadores, estatísticas, mapas ou avisos fictícios para preencher espaços visuais. Utilize dados existentes e estados vazios bem desenhados quando não houver conteúdo.

## 8.3 Componentes e sistema visual

Crie um sistema consistente com tokens CSS para:

- Cores e estados semânticos.
- Tipografia e escala de títulos.
- Espaçamentos.
- Larguras e breakpoints.
- Raios e bordas.
- Elevação/sombras.
- Foco e estados interativos.
- Camadas e modais.

Revise e redesenhe, conforme necessário:

- Cabeçalho e navegação.
- Menu lateral ou alternativa escolhida.
- Cartões de serviço.
- Avisos e comunicados.
- Chamados e indicadores de status.
- Formulários.
- Pesquisa e filtros, se já existentes.
- Abas.
- Modais.
- Toasts.
- Área administrativa.
- Rodapé de emergência.
- Estados vazios, loading, erro, sucesso e disabled.

Cada componente precisa ter comportamento visual consistente, não apenas aparência agradável.

## 8.4 Responsividade real

Desenhe mobile-first e valide pelo menos:

- 360 × 800 px (celular pequeno);
- 390 × 844 px (celular comum);
- 768 × 1024 px (tablet);
- 1366 × 768 px (notebook);
- 1920 × 1080 px (desktop amplo).

Essas dimensões são alvos de validação, não limites rígidos.

No celular, reorganize navegação, cards, ações e formulários. Não apenas reduza a largura do desktop. Evite rolagem horizontal, botões pequenos e elementos fixos que cubram conteúdo.

## 8.5 Acessibilidade e conteúdo

Preserve e melhore:

- HTML semântico.
- Navegação integral por teclado.
- Foco visível e ordem lógica.
- ARIA quando necessário, sem atributos redundantes.
- Contraste adequado.
- Labels e mensagens de erro associados aos campos.
- Foco inicial e retorno de foco em modais.
- Fechamento por Escape quando apropriado.
- `prefers-reduced-motion`.
- Linguagem clara em português brasileiro.

Não use texto fictício ou lorem ipsum na entrega.

---

# 9. INTEGRAÇÃO DO NOVO LAYOUT COM O SISTEMA

O redesign não pode ser apenas uma imagem ou protótipo estático.

Conecte o novo layout aos dados e às funções reais do BPM:

- Navegação deve trocar as views corretamente.
- Botões devem executar ações reais.
- Formulários devem validar e persistir.
- Modais devem abrir, fechar e devolver o foco corretamente.
- Preferências devem continuar salvando e sendo aplicadas.
- Chamados devem manter criação, status, histórico, votos e ordenação.
- Módulo de serviços deve continuar respeitando o manifesto/addon.
- Avisos devem respeitar validade.
- Backup e restauração devem continuar acessíveis.
- Rodapé de emergência deve preservar os números protegidos.

Não entregue botões decorativos ou elementos que pareçam clicáveis sem ação.

---

# 10. ETAPA 6 — NOVAS FUNCIONALIDADES

As novas funções devem ser implementadas com base nos requisitos que o responsável pelo projeto fornecer. Não invente funcionalidades e não confunda sugestões suas com requisitos aprovados.

Use este campo para a lista de requisitos:

```text
NOVAS FUNCIONALIDADES SOLICITADAS:
[INSERIR AQUI A LISTA DE FUNCIONALIDADES]
```

Para cada funcionalidade, antes de codificar:

1. Descreva o objetivo e o problema que resolve.
2. Defina o fluxo do usuário.
3. Identifique telas, componentes e estados envolvidos.
4. Identifique dados de entrada, saída e persistência.
5. Identifique impactos no schema e nos backups.
6. Identifique dependências e requisitos de backend.
7. Defina critérios de aceite verificáveis.

Implemente as funções sem quebrar os módulos existentes. Caso a lista ainda não tenha sido fornecida, conclua auditoria, correções e redesign, e então solicite apenas a especificação das funções que faltam. Não preencha a lacuna com funcionalidades inventadas.

---

# 11. REGRAS DE ARQUITETURA E EVOLUÇÃO

- Preserve JavaScript Vanilla enquanto ele atender ao escopo.
- Não introduza React, Vue, Angular, TypeScript, Tailwind ou bundlers por preferência pessoal.
- Não crie backend fictício, API simulada como se fosse real ou banco de dados inexistente.
- Mantenha separação entre interface, regras de negócio, persistência e configuração.
- Reduza o acoplamento do `app.js` gradualmente, com módulos pequenos e responsabilidades claras.
- Mantenha a API interna de `BPMDataService` estável ou documente qualquer alteração.
- Preserve a compatibilidade dos dados existentes.
- Só aumente `SCHEMA_VERSION` se houver mudança real no modelo de dados.
- Se houver migração, implemente caminhos sequenciais, idempotentes e testáveis.
- Preserve também as chaves independentes de votos/ordenação, ou migre-as explicitamente.
- Centralize tokens visuais e evite CSS duplicado.
- Evite adicionar dependências externas para funções que podem ser resolvidas nativamente.

Se uma arquitetura diferente for realmente necessária, apresente comparação de opções, custos, riscos e plano de transição antes de aplicá-la.

---

# 12. CRITÉRIOS DE ACEITE

A entrega só pode ser considerada concluída quando:

### Integridade
- Os dados existentes não foram apagados ou corrompidos.
- Migrações e backups continuam funcionando.
- As chaves antigas foram preservadas ou migradas com segurança.

### Funcionalidade
- Todas as funções antigas verificadas continuam operacionais.
- Novas funções solicitadas atendem aos critérios de aceite.
- Não existem controles sem ação.

### Visual
- O redesign é claramente diferente da versão original.
- Existe coerência de design entre telas e componentes.
- A experiência funciona nas larguras de tela previstas.
- Não há overflow ou conteúdo cortado.

### Qualidade
- Não há erros críticos de console conhecidos.
- Não há erros de sintaxe nos arquivos alterados.
- Não há regressões conhecidas nas jornadas essenciais.
- Pontos não testados são identificados, sem alegação falsa de validação.

### Segurança e transparência
- Dados demonstrativos continuam identificados como demonstrativos.
- Autenticação local não é anunciada como segura.
- A maré não é anunciada como dado meteorológico em tempo real.
- Limitações de `localStorage` são documentadas.

---

# 13. ENTREGA OBRIGATÓRIA

Ao finalizar, forneça:

1. Projeto completo atualizado, mantendo a estrutura executável.
2. ZIP completo, se o ambiente permitir gerar arquivos.
3. Relatório de auditoria com defeitos confirmados e corrigidos.
4. Resumo das decisões de arquitetura.
5. Relação de funcionalidades preservadas.
6. Relação de funcionalidades novas implementadas.
7. Descrição do novo sistema visual.
8. Testes executados e respectivos resultados.
9. Testes que ainda dependem de execução manual.
10. Limitações e dependências externas restantes.
11. README atualizado e coerente com a versão efetivamente entregue.

Não entregue apenas fragmentos de código, prints ou orientações para o usuário fazer manualmente o trabalho que o ambiente permite executar.

Não diga “tudo funcionando” sem validação. Não oculte erros remanescentes. Se uma entrega não puder ser concluída, identifique exatamente o que faltou e forneça o melhor resultado funcional possível.

---

# 14. COMANDO INICIAL

Comece agora pela Etapa 0 e Etapa 1:

- Leia todos os arquivos fornecidos.
- Mapeie a arquitetura real e os contratos entre os módulos.
- Identifique riscos de perda de dados e regressão.
- Audite HTML, CSS, JavaScript, persistência, segurança, responsividade e acessibilidade.
- Compare os arquivos de seed.
- Produza o relatório técnico com evidências.
- Apresente a proposta visual Atlas Cívico Costeiro aplicada às telas reais do BPM.

Depois, siga o protocolo de execução. Corrija primeiro os problemas encontrados, valide as correções e só então aplique o redesign. Integre o novo layout às funcionalidades existentes. Implemente as novas funções somente conforme os requisitos fornecidos.

**Regra máxima: preserve a integridade do produto. Uma interface bonita com dados quebrados ou funcionalidades falsas é uma regressão, não uma evolução.**
