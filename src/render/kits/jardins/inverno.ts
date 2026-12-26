import { elipse, RAIO, type Jardim } from './oficina';

// inverno: por desenhar.
export const inverno: Jardim = {
  escala: 1.04,
  chao: [{ poly: elipse(0, 0, RAIO, RAIO, 26), color: '#7d9a50', relva: true }],
  agua: [{ poly: elipse(0, 0.08, 0.15, 0.1, 20), y: 0.007, fundo: '#40705c', fundura: 0.026 }],
  plantas: [],
  kit: (o) => {
    o.parede(0.28, 0.1, 0.12, 0, 0, -0.25, '#e8dfca');
  },
};
