/**
 * The templates the product offers. Exercises are named by their key in
 * `catalog/exercises.json`. They are a starting point the personal reviews, and
 * need the review of a professional of physical education before the launch.
 */
export interface ReadyExercise {
  key: string;
  sets: number;
  reps?: [number, number];
  seconds?: number;
  rest: number;
}

export interface ReadyTemplate {
  key: string;
  name: string;
  description: string;
  workouts: { name: string; exercises: ReadyExercise[] }[];
}

/** Same sets, repetitions and rest for each exercise of the list. */
const reps = (
  sets: number,
  range: [number, number],
  rest: number,
  ...keys: string[]
): ReadyExercise[] => keys.map((key) => ({ key, sets, reps: range, rest }));

const timed = (
  sets: number,
  seconds: number,
  rest: number,
  ...keys: string[]
): ReadyExercise[] => keys.map((key) => ({ key, sets, seconds, rest }));

export const READY_TEMPLATES: ReadyTemplate[] = [
  {
    key: 'beginner-full-body',
    name: 'Iniciante: corpo todo',
    description: 'Duas fichas para alternar, 3 séries de 12.',
    workouts: [
      {
        name: 'Corpo todo A',
        exercises: [
          ...reps(3, [12, 12], 60, 'leg-press-45', 'mesa-flexora'),
          ...reps(3, [12, 12], 60, 'supino-na-maquina'),
          ...reps(3, [12, 12], 60, 'puxada-frontal-na-polia'),
          ...reps(3, [12, 12], 60, 'elevacao-lateral', 'triceps-corda'),
          ...timed(3, 30, 45, 'prancha-frontal'),
        ],
      },
      {
        name: 'Corpo todo B',
        exercises: [
          ...reps(3, [12, 12], 60, 'agachamento-goblet', 'ponte-de-gluteos'),
          ...reps(3, [12, 12], 60, 'remada-baixa-na-polia'),
          ...reps(3, [12, 12], 60, 'desenvolvimento-na-maquina'),
          ...reps(3, [12, 12], 60, 'rosca-alternada-com-halteres'),
          ...reps(3, [12, 12], 45, 'panturrilha-sentado', 'abdominal-supra'),
        ],
      },
    ],
  },
  {
    key: 'upper-lower',
    name: 'Superior e inferior',
    description: 'Para quatro dias na semana, 4 séries de 8 a 12.',
    workouts: [
      {
        name: 'Superior',
        exercises: [
          ...reps(4, [8, 12], 90, 'supino-reto-com-barra'),
          ...reps(4, [8, 12], 90, 'remada-curvada-com-barra'),
          ...reps(4, [8, 12], 90, 'desenvolvimento-com-halteres'),
          ...reps(4, [8, 12], 75, 'puxada-frontal-na-polia'),
          ...reps(4, [8, 12], 60, 'rosca-direta-com-barra', 'triceps-testa'),
        ],
      },
      {
        name: 'Inferior',
        exercises: [
          ...reps(4, [8, 12], 120, 'agachamento-livre'),
          ...reps(4, [8, 12], 90, 'levantamento-terra-romeno-com-halteres'),
          ...reps(4, [8, 12], 90, 'leg-press-45'),
          ...reps(4, [8, 12], 60, 'cadeira-flexora'),
          ...reps(4, [8, 12], 45, 'panturrilha-em-pe-na-maquina'),
          ...reps(4, [8, 12], 45, 'abdominal-na-polia'),
        ],
      },
    ],
  },
  {
    key: 'push-pull-legs',
    name: 'Empurrar, puxar e pernas',
    description: 'Três fichas por grupo de movimento, 4 séries de 8 a 12.',
    workouts: [
      {
        name: 'Empurrar',
        exercises: [
          ...reps(4, [8, 12], 90, 'supino-reto-com-barra'),
          ...reps(4, [8, 12], 90, 'supino-inclinado-com-halteres'),
          ...reps(4, [8, 12], 90, 'desenvolvimento-com-halteres'),
          ...reps(4, [8, 12], 60, 'elevacao-lateral', 'voador-na-maquina'),
          ...reps(4, [8, 12], 60, 'triceps-na-polia-com-barra'),
        ],
      },
      {
        name: 'Puxar',
        exercises: [
          ...reps(4, [8, 12], 90, 'puxada-frontal-na-polia'),
          ...reps(4, [8, 12], 90, 'remada-curvada-com-barra'),
          ...reps(4, [8, 12], 75, 'remada-baixa-na-polia'),
          ...reps(4, [8, 12], 60, 'face-pull', 'rosca-direta-com-barra'),
          ...reps(4, [8, 12], 60, 'rosca-martelo'),
        ],
      },
      {
        name: 'Pernas',
        exercises: [
          ...reps(4, [8, 12], 120, 'agachamento-livre'),
          ...reps(4, [8, 12], 90, 'stiff-com-barra', 'leg-press-45'),
          ...reps(4, [8, 12], 60, 'cadeira-extensora', 'mesa-flexora'),
          ...reps(4, [8, 12], 45, 'panturrilha-em-pe-na-maquina'),
        ],
      },
    ],
  },
  {
    key: 'glutes-legs',
    name: 'Glúteos e pernas',
    description: 'Duas fichas com ênfase em glúteos, 4 séries de 10 a 15.',
    workouts: [
      {
        name: 'Glúteos',
        exercises: [
          ...reps(4, [10, 15], 90, 'elevacao-pelvica-com-barra'),
          ...reps(4, [10, 15], 90, 'agachamento-bulgaro'),
          ...reps(4, [10, 15], 75, 'levantamento-terra-romeno-com-halteres'),
          ...reps(4, [10, 15], 45, 'cadeira-abdutora', 'coice-na-polia'),
        ],
      },
      {
        name: 'Pernas',
        exercises: [
          ...reps(4, [10, 15], 90, 'agachamento-livre', 'leg-press-45'),
          ...reps(4, [10, 15], 60, 'cadeira-extensora', 'mesa-flexora'),
          ...reps(4, [10, 15], 45, 'afundo-com-halteres'),
          ...reps(4, [10, 15], 45, 'panturrilha-sentado'),
        ],
      },
    ],
  },
  {
    key: 'conditioning',
    name: 'Condicionamento',
    description: 'Duas fichas com descanso curto, 3 séries.',
    workouts: [
      {
        name: 'Circuito A',
        exercises: [
          ...timed(1, 600, 60, 'bicicleta-ergometrica'),
          ...reps(3, [15, 15], 30, 'agachamento-goblet', 'flexao-de-bracos'),
          ...reps(3, [15, 15], 30, 'kettlebell-swing'),
          ...timed(3, 30, 30, 'corda-naval', 'prancha-frontal'),
        ],
      },
      {
        name: 'Circuito B',
        exercises: [
          ...timed(1, 600, 60, 'eliptico'),
          ...reps(3, [15, 15], 30, 'thruster-com-halteres'),
          ...reps(3, [15, 15], 30, 'remada-unilateral-com-halter', 'burpee'),
          ...timed(3, 60, 30, 'pular-corda'),
          ...reps(3, [15, 15], 30, 'dead-bug'),
        ],
      },
    ],
  },
  {
    key: 'home-dumbbells',
    name: 'Em casa, com halteres',
    description: 'Duas fichas com halteres e peso do corpo, 3 séries de 12.',
    workouts: [
      {
        name: 'Em casa A',
        exercises: [
          ...reps(3, [12, 12], 60, 'agachamento-goblet', 'ponte-de-gluteos'),
          ...reps(3, [12, 12], 60, 'flexao-de-bracos'),
          ...reps(3, [12, 12], 60, 'remada-unilateral-com-halter'),
          ...reps(3, [12, 12], 60, 'desenvolvimento-com-halteres'),
          ...timed(3, 30, 45, 'prancha-frontal'),
        ],
      },
      {
        name: 'Em casa B',
        exercises: [
          ...reps(3, [12, 12], 60, 'afundo-com-halteres'),
          ...reps(3, [12, 12], 60, 'levantamento-terra-romeno-com-halteres'),
          ...reps(3, [12, 12], 60, 'supino-reto-com-halteres'),
          ...reps(3, [12, 12], 45, 'rosca-alternada-com-halteres'),
          ...reps(3, [12, 12], 45, 'triceps-frances-com-halter'),
          ...reps(3, [12, 12], 45, 'elevacao-de-panturrilha-unilateral'),
          ...reps(3, [12, 12], 45, 'abdominal-supra'),
        ],
      },
    ],
  },
];
