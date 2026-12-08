// Rotina de exemplo: ponto de partida editável.
// Horários, dias, XP e textos podem ser alterados em Hábitos e Tarefas.
// Recebe as funções utilitárias por parâmetro para não criar import circular com store.js.

const ALL = [0, 1, 2, 3, 4, 5, 6];
const MON_SAT = [1, 2, 3, 4, 5, 6];
const WORK = [1, 2, 3, 4, 5];

export const TREINO_HOWTO = 'Aquecer 5 a 10 min antes. O horário é flexível.\n'
  + 'Faça pela sessão guiada em Treinos > Em casa, com a rotina de mesmo nome (Força A, Força B, Força C, Cardio leve, Descanso ativo): ela conta para a meta de treinos.\n'
  + 'Sábado: cardio ao ar livre (caminhada rápida, bike ou corrida leve).\n'
  + 'Dia ruim: troque por uma caminhada leve.';

const HOWTO = {
  treino: TREINO_HOWTO,
  agua: 'Copo de 250 ml. 8 copos = 2 L. Toque em + a cada copo.',
  acordar: 'Levante no horário combinado e beba um copo de água antes de olhar o celular.',
  prioridades: 'Escreva de 1 a 3 prioridades do dia. Se só der para fazer uma, qual é?',
  trabalho: 'Bloco de foco sem notificações. Celular longe, uma tarefa por vez.',
  leitura: '10 páginas por dia somam um livro por mês. Leia em um horário fixo.',
  estudo: 'Estude em bloco próprio, praticando: exercícios e questões rendem mais que reler.\nUse Estudos para registrar a sessão e agendar as revisões.',
  planejar: 'Revise o dia, escolha as prioridades de amanhã e reduza as telas.',
  delivery: 'Cozinhar ou levar comida pronta. Marque no fim do dia se cumpriu.',
  dormir: 'Sem tela e na cama no horário combinado. Sono regular melhora todo o resto.',
};

export function defaultRoutine({ uid, today }) {
  const habit = (time, name, area, xp, days, extra = {}) => ({
    id: uid(), name, area, xp, days, time, howto: '', target: 1, unit: '',
    archived: false, createdAt: today, ...extra,
  });

  const habits = [
    habit('', 'Água', 'alimentacao', 15, ALL, { target: 8, unit: 'copos', howto: HOWTO.agua }),
    habit('07:00', 'Acordar no horário + 1 copo de água', 'pessoal', 5, MON_SAT, { howto: HOWTO.acordar }),
    habit('07:30', 'Treino: força A (superiores)', 'treino', 25, [1], { howto: HOWTO.treino }),
    habit('07:30', 'Cardio leve 30 a 40 min + mobilidade', 'treino', 25, [2], { howto: HOWTO.treino }),
    habit('07:30', 'Treino: força B (inferiores + core)', 'treino', 25, [3], { howto: HOWTO.treino }),
    habit('07:30', 'Descanso ativo: caminhada leve + alongamento', 'treino', 15, [4], { howto: HOWTO.treino }),
    habit('07:30', 'Treino: força C (corpo inteiro)', 'treino', 25, [5], { howto: HOWTO.treino }),
    habit('07:30', 'Cardio ao ar livre', 'treino', 25, [6], { howto: HOWTO.treino }),
    habit('08:30', 'Café da manhã (proteína + fibra)', 'alimentacao', 5, ALL),
    habit('08:45', 'Definir 1 a 3 prioridades do dia', 'trabalho', 5, MON_SAT, { howto: HOWTO.prioridades }),
    habit('09:00', 'Trabalho: bloco 1 (sem notificações)', 'trabalho', 10, WORK, { howto: HOWTO.trabalho }),
    habit('12:30', 'Almoço longe da tela', 'alimentacao', 5, ALL),
    habit('14:00', 'Trabalho: bloco 2', 'trabalho', 10, WORK, { howto: HOWTO.trabalho }),
    habit('18:30', 'Leitura: 10 páginas', 'leitura', 10, MON_SAT, { howto: HOWTO.leitura }),
    habit('20:00', 'Bloco de estudo 50 a 60 min', 'estudos', 20, MON_SAT, { howto: HOWTO.estudo }),
    habit('22:00', 'Planejar amanhã e reduzir telas', 'pessoal', 5, MON_SAT, { howto: HOWTO.planejar }),
    habit('22:30', 'Sem delivery hoje', 'financas', 10, ALL, { howto: HOWTO.delivery }),
    habit('23:00', 'Sem tela e deitar até 23:30', 'pessoal', 10, ALL, { howto: HOWTO.dormir }),
  ];

  return { habits, tasks: [] };
}
