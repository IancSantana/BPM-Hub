window.BPM_DEMO_SEED = {
  "demoMode": true,
  "demoAuth": {
    "user": "admin",
    "pass": "bpm123"
  },
  "tide": {
    "lowHeight": "0.4 m",
    "lowTime": "11:42",
    "highHeight": "2.1 m",
    "highTime": "17:58",
    "stage": "calma",
    "atualizadoEm": "2026-12-17T08:15:00-03:00",
    "fonte": "Referência local de demonstração"
  },
  "announcements": [
    {
      "id": "ann-1",
      "tipo": "Água",
      "titulo": "Manutenção de rede no Centro e imediações",
      "descricao": "Oscilação temporária no abastecimento até as 16h; recomenda-se reserva na caixa d'água.",
      "urgente": true,
      "validoAte": "2026-12-18",
      "criadoEm": "2026-12-17T07:30:00-03:00",
      "atualizadoEm": "2026-12-17T07:30:00-03:00"
    },
    {
      "id": "ann-2",
      "tipo": "Energia",
      "titulo": "Poda preventiva na faixa litorânea",
      "descricao": "Equipe em campo sem desligamento prolongado previsto para residências.",
      "urgente": false,
      "validoAte": "2026-12-20",
      "criadoEm": "2026-12-16T15:00:00-03:00",
      "atualizadoEm": "2026-12-16T15:00:00-03:00"
    },
    {
      "id": "ann-3",
      "tipo": "Água",
      "titulo": "Reparo emergencial na faixa sul",
      "descricao": "Serviço concluído e abastecimento normalizado.",
      "urgente": false,
      "validoAte": "2026-12-12",
      "criadoEm": "2026-12-11T09:00:00-03:00",
      "atualizadoEm": "2026-12-12T14:20:00-03:00"
    }
  ],
  "nextTicketSeq": 105,
  "tickets": [
    {
      "id": "BPM-104",
      "categoria": "Via / Calçamento",
      "local": "Centro — Rua Principal",
      "descricao": "Trecho com desnível próximo à esquina aguardando avaliação da equipe.",
      "status": "aberto",
      "respostaEquipe": "",
      "criadoEm": "2026-12-17T09:10:00-03:00",
      "atualizadoEm": "2026-12-17T09:10:00-03:00",
      "historico": [
        {
          "status": "aberto",
          "em": "2026-12-17T09:10:00-03:00",
          "nota": "Chamado registrado pelo cidadão."
        }
      ]
    },
    {
      "id": "BPM-103",
      "categoria": "Iluminação Pública",
      "local": "Acesso às Aldeias",
      "descricao": "Dois postes apagados no trecho de curva.",
      "status": "em_andamento",
      "respostaEquipe": "Equipe de manutenção elétrica agendada para substituição dos relés.",
      "criadoEm": "2026-12-15T18:40:00-03:00",
      "atualizadoEm": "2026-12-16T10:15:00-03:00",
      "historico": [
        {
          "status": "aberto",
          "em": "2026-12-15T18:40:00-03:00",
          "nota": "Chamado registrado pelo cidadão."
        },
        {
          "status": "em_andamento",
          "em": "2026-12-16T10:15:00-03:00",
          "nota": "Equipe de manutenção elétrica agendada para substituição dos relés."
        }
      ]
    },
    {
      "id": "BPM-102",
      "categoria": "Limpeza / Orla",
      "local": "Praia do Forte",
      "descricao": "Mutirão de limpeza concluído após o fim de semana.",
      "status": "resolvido",
      "respostaEquipe": "Resíduos recolhidos e faixa de areia liberada pela equipe de zeladoria.",
      "criadoEm": "2026-12-13T17:00:00-03:00",
      "atualizadoEm": "2026-12-14T11:30:00-03:00",
      "historico": [
        {
          "status": "aberto",
          "em": "2026-12-13T17:00:00-03:00",
          "nota": "Chamado registrado pelo cidadão."
        },
        {
          "status": "resolvido",
          "em": "2026-12-14T11:30:00-03:00",
          "nota": "Resíduos recolhidos e faixa de areia liberada pela equipe de zeladoria."
        }
      ]
    },
    {
      "id": "BPM-101",
      "categoria": "Iluminação Pública",
      "local": "Orla Principal",
      "descricao": "Luminária substituída próximo ao acesso da praia.",
      "status": "resolvido",
      "respostaEquipe": "Lâmpada e reator trocados no ponto indicado.",
      "criadoEm": "2026-12-10T19:20:00-03:00",
      "atualizadoEm": "2026-12-11T15:05:00-03:00",
      "historico": [
        {
          "status": "aberto",
          "em": "2026-12-10T19:20:00-03:00",
          "nota": "Chamado registrado pelo cidadão."
        },
        {
          "status": "resolvido",
          "em": "2026-12-11T15:05:00-03:00",
          "nota": "Lâmpada e reator trocados no ponto indicado."
        }
      ]
    }
  ],
  "servicesData": {
    "saudeUnidades": [
      {
        "id": "ubs-central",
        "nome": "UBS Central",
        "setor": "Centro",
        "status": "em_outro_ponto",
        "horario": "07:00 às 17:00",
        "localAlternativo": "Escola Municipal do Centro (Sala Anexo — entrada lateral)",
        "observacao": "Reforma elétrica na recepção principal; consultas mantidas no ponto provisório.",
        "validoAte": "2026-12-23",
        "atualizadoEm": "2026-12-17T08:00:00-03:00"
      },
      {
        "id": "ubs-forte",
        "nome": "Posto de Saúde Praia do Forte",
        "setor": "Faixa Sul / Praia do Forte",
        "status": "aberto",
        "horario": "07:00 às 16:00",
        "localAlternativo": "",
        "observacao": "Atendimento clínico e sala de vacinação funcionando normalmente.",
        "validoAte": "",
        "atualizadoEm": "2026-12-17T07:50:00-03:00"
      },
      {
        "id": "ubs-sao-francisco",
        "nome": "Unidade de Saúde Aldeia São Francisco",
        "setor": "Aldeia São Francisco",
        "status": "urgencia",
        "horario": "07:00 às 13:00",
        "localAlternativo": "",
        "observacao": "Somente acolhimento prioritário e urgências hoje; consultas eletivas remarcadas.",
        "validoAte": "2026-12-18",
        "atualizadoEm": "2026-12-17T08:05:00-03:00"
      },
      {
        "id": "ubs-tracoeira",
        "nome": "Posto de Apoio Tracoeira",
        "setor": "Aldeia Tracoeira",
        "status": "fechado",
        "horario": "Reabre em 18/12 às 07:00",
        "localAlternativo": "",
        "observacao": "Manutenção preventiva programada no turno da tarde.",
        "validoAte": "2026-12-17",
        "atualizadoEm": "2026-12-17T08:10:00-03:00"
      }
    ],
    "acoesComunitarias": [
      {
        "id": "acao-1",
        "titulo": "Vacinação Antirrábica de Cães e Gatos",
        "data": "2026-12-19",
        "horario": "08:00 às 13:00",
        "local": "Praça da Igreja de São Miguel — Centro",
        "publico": "Cães e gatos a partir de 3 meses",
        "levar": "Carteira de vacinação do animal (se possuir) e coleira/guia",
        "validoAte": "2026-12-19",
        "atualizadoEm": "2026-12-16T16:00:00-03:00"
      },
      {
        "id": "acao-2",
        "titulo": "Mutirão de Documentação e Cartão SUS",
        "data": "2026-12-22",
        "horario": "08:30 às 15:00",
        "local": "CRAS / Anexo da Prefeitura",
        "publico": "Moradores da sede e das aldeias",
        "levar": "Certidão ou RG antigo, CPF e comprovante de residência",
        "validoAte": "2026-12-22",
        "atualizadoEm": "2026-12-15T11:20:00-03:00"
      },
      {
        "id": "acao-3",
        "titulo": "Ação de Limpeza Costeira — Orla Principal",
        "data": "2026-12-10",
        "horario": "07:00 às 11:00",
        "local": "Orla Principal / Mirante",
        "publico": "Moradores e voluntários",
        "levar": "Protetor solar e garrafa de água",
        "validoAte": "2026-12-10",
        "atualizadoEm": "2026-12-09T14:00:00-03:00"
      }
    ],
    "eventosPrefeitura": [
      {
        "id": "evt-1",
        "categoria": "Prefeitura",
        "titulo": "Audiência Pública — Planejamento de Verão",
        "data": "2026-12-21",
        "horario": "18:00",
        "local": "Auditório / Câmara Municipal",
        "descricao": "Pauta: coleta na orla, ordenamento de trânsito e reforço nos postos de saúde durante a alta estação.",
        "validoAte": "2026-12-21",
        "atualizadoEm": "2026-12-16T09:30:00-03:00"
      },
      {
        "id": "evt-2",
        "categoria": "Evento",
        "titulo": "Feira Cultural e Artesanato Local",
        "data": "2026-12-26",
        "horario": "16:00 às 21:00",
        "local": "Largo da Orla Principal",
        "descricao": "Exposição de artesanato, gastronomia típica e apresentações culturais abertas ao público.",
        "validoAte": "2026-12-26",
        "atualizadoEm": "2026-12-15T14:00:00-03:00"
      },
      {
        "id": "evt-3",
        "categoria": "Expediente",
        "titulo": "Ponto facultativo — Véspera de Natal",
        "data": "2026-12-24",
        "horario": "A partir das 12:00",
        "local": "Sede Administrativa da Prefeitura",
        "descricao": "Serviços essenciais de urgência e limpeza urbana mantêm escala normal.",
        "validoAte": "2026-12-24",
        "atualizadoEm": "2026-12-17T08:00:00-03:00"
      },
      {
        "id": "evt-0",
        "categoria": "Evento",
        "titulo": "Encontro Comunitário da Pesca Artesanal",
        "data": "2026-12-08",
        "horario": "15:00",
        "local": "Associação dos Pescadores",
        "descricao": "Reunião encerrada sobre cadastro e sinalização costeira.",
        "validoAte": "2026-12-08",
        "atualizadoEm": "2026-12-07T10:00:00-03:00"
      }
    ],
    "coletaLixo": [
      {
        "id": "col-1",
        "setor": "Centro e Orla Principal",
        "diasHorario": "Segunda, quarta e sexta — a partir das 06:30 (exemplo)"
      },
      {
        "id": "col-2",
        "setor": "Praia do Forte e Setor Sul",
        "diasHorario": "Terça, quinta e sábado — a partir das 07:00 (exemplo)"
      },
      {
        "id": "col-3",
        "setor": "Aldeias e Setor Oeste",
        "diasHorario": "Confirmar rota semanal oficial no Admin"
      }
    ],
    "atendimentos": [
      {
        "id": "atd-1",
        "orgao": "Prefeitura Municipal",
        "horario": "Segunda a sexta, 08:00 às 13:00 (exemplo)",
        "observacao": "Protocolo geral, tributos e ouvidoria presencial."
      },
      {
        "id": "atd-2",
        "orgao": "CRAS",
        "horario": "Segunda a sexta, 08:00 às 14:00 (exemplo)",
        "observacao": "Atendimento social, CadÚnico e encaminhamentos."
      },
      {
        "id": "atd-3",
        "orgao": "Conselho Tutelar",
        "horario": "Segunda a sexta, 08:00 às 16:00 (exemplo)",
        "observacao": "Atualizar número de plantão no Admin antes de publicar."
      }
    ],
    "contatos": [
      {
        "id": "cnt-1",
        "nome": "SAMU — Urgência médica",
        "telefone": "192",
        "observacao": "Número nacional gratuito 24h.",
        "oficial": true
      },
      {
        "id": "cnt-2",
        "nome": "Defesa Civil",
        "telefone": "199",
        "observacao": "Riscos climáticos, alagamentos e emergências.",
        "oficial": true
      },
      {
        "id": "cnt-3",
        "nome": "Corpo de Bombeiros",
        "telefone": "193",
        "observacao": "Resgate, salvamento e incêndios.",
        "oficial": true
      },
      {
        "id": "cnt-4",
        "nome": "Polícia Militar",
        "telefone": "190",
        "observacao": "Emergências de segurança pública.",
        "oficial": true
      },
      {
        "id": "cnt-5",
        "nome": "Ouvidoria / Prefeitura Local",
        "telefone": "",
        "observacao": "Inserir telefone oficial no painel Admin antes da publicação.",
        "oficial": false
      }
    ]
  }
};
