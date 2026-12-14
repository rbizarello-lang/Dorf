// Enquadramentos reproduzíveis. Depois do zoom vêm os dois deslocamentos no mapa e o giro.
export const landscapes = {
  provenca: {
    name:'Provença', seed:26, auto:39, q:-1, r:-2,
    lesson:{auto:17,move:[-1,-3,0],cam:[5.4,0,-.23,.54],crop:'lavanda'},
    cams:{ jogo:[6.4,-.05,-.26,.54], perto:[3.65,-.12,-.14,.62], perfil:[5.25,-.25,-.35,1.24], alto:[8,-.28,-.38,.23] },
  },
  chamonix: {
    name:'Chamonix', seed:26, auto:39, q:-1, r:-2,
    lesson:{auto:17,move:[-1,-3,0],cam:[5.1,0,-.16,.42],crop:'feno'},
    cams:{ jogo:[6.55,-.44,-.21,.54], perto:[3.65,-.58,1.53,.48], perfil:[5.15,-.5,.84,1.10], alto:[8.2,-.58,-.23,.23] },
  },
  holanda: {
    name:'Holanda Dourada', seed:6, auto:39, q:1, r:2,
    lesson:{auto:18,move:[1,1,4],cam:[5.2,-.2,.02,.31],crop:'tulipas'},
    cams:{ jogo:[6.45,0,0,.28], perto:[3.55,-1.18,.35,.34], perfil:[5.4,0,0,1.1], alto:[8,0,0,.65] },
  },
};
