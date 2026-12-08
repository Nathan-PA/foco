# Foco

[![CI](https://github.com/Nathan-PA/foco/actions/workflows/ci.yml/badge.svg)](https://github.com/Nathan-PA/foco/actions/workflows/ci.yml)

PWA gamificado para acompanhar hábitos, estudos, metas, alimentação, peso e treinos. Funciona offline, sem servidor e sem conta: todos os dados ficam no `localStorage` do seu navegador.

HTML, CSS e JavaScript puros (módulos ES), sem etapa de build e sem dependências em tempo de execução.

## Funcionalidades

- **Hoje:** painel do dia com missões, hábitos por horário, tarefas e modo foco (timer).
- **Hábitos:** horário, dias da semana, XP, guia de "como fazer" e hábitos de quantidade com contador (por exemplo, 8 copos de água).
- **Tarefas e metas:** metas numéricas com prazo, automáticas (livros, aulas, treinos, horas de foco) ou manuais.
- **Estudos:** sessões em blocos guiados, questões e revisão espaçada por tópico.
- **Biblioteca:** livros e progresso de leitura.
- **Treinos:** sessões guiadas em casa (sem aparelho) com cronômetro e rodadas, além de registro de treino com carga.
- **Corpo:** diário alimentar com busca na Tabela TACO, peso, estimativa de gasto calórico e metas.
- **Anotações:** notas fixáveis por área.
- **Perfil:** nível, conquistas, backup e restauração em JSON.
- **PWA:** instalável e funcional offline (service worker).

## Como funcionam o XP, a sequência e os escudos

- Cada hábito, tarefa, sessão de estudo, treino e registro rende XP. O nível sobe conforme o XP total.
- Bater a **meta mínima diária** de XP (padrão: 60, ajustável) mantém a **sequência**. Cada dia de sequência aumenta o bônus de XP em 1%, até 50%.
- **Dias de descanso** (padrão: domingo) e **dias de evento** não cobram a meta e não quebram a sequência.
- A cada 7 dias seguidos você ganha um **escudo** (máximo de 3). Um escudo recupera um dia perdido (ontem).
- Todo dia há 3 missões novas, com bônus de até 40 XP.

## Revisão espaçada

Cada tópico de estudo tem um estágio de domínio, e o intervalo até a próxima revisão cresce com o estágio: 1, 3, 7, 16, 35 e 90 dias.

- Ao fechar uma sessão com questões, a taxa de acerto decide o estágio: 85% ou mais avança, de 60% a 85% mantém, abaixo de 60% recomeça do primeiro estágio.
- A sessão segue fases de recuperação ativa: lembrar sem consultar, teoria ativa, questões e correção dos erros. Em revisão, a maior parte do tempo vai para as questões.
- Tópicos com revisão vencida aparecem primeiro nas sugestões.

## Como rodar

Não há build. Sirva a pasta com qualquer servidor estático:

```bash
npx serve .
```

O service worker só registra em `localhost` ou HTTPS. Abra o endereço mostrado pelo comando.

## Testes

Requer Node.js 20 ou superior (usa o executor nativo `node:test`):

```bash
npm test
```

## Personalização

- `js/routine.js`: hábitos iniciais de exemplo.
- `js/presets.js`: metas, livros, tópicos de estudo, rotinas de treino e anotações de exemplo.
- Tudo também pode ser editado dentro do próprio app.

O fuso horário usado para virar o dia é `America/Sao_Paulo` (constante `TZ` em `js/store.js`).

## Dados e créditos

A tabela de alimentos em `data/foods.json` vem da **Tabela Brasileira de Composição de Alimentos (TACO)**, do Núcleo de Estudos e Pesquisas em Alimentação (NEPA) da Universidade Estadual de Campinas (UNICAMP).

## Privacidade

As fontes (Outfit e JetBrains Mono) são carregadas do Google Fonts, o que envia o IP do visitante ao Google; se precisar evitar isso, hospede as fontes localmente.

## Licença

[MIT](LICENSE)
