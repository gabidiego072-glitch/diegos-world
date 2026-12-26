// Perfiles de los recipientes: línea central de la pared (radio, altura) desde la base al borde.
// Los usan a la vez la física (colisiones) y Blender (tools/blender_modelos.py), así modelo y choque coinciden.
export const RECIPIENTES = {
  tarro:   { t: .17, borde: 2.22, p: [[.86,.1],[1.08,.38],[1.12,1.2],[1.07,1.98],[.94,2.26],[.94,2.66]] },
  cuenco:  { t: .17, borde: 1.36, p: [[1.1,.1],[1.33,.38],[1.34,1.12],[1.07,1.38],[1.07,1.66]] },
  taza:    { t: .17, borde: 1.02, p: [[.88,.1],[.96,.95],[1.18,1.14],[1.2,2.02]] },
  maceta:  { t: .17, borde: 1.68, p: [[.74,.1],[1.0,1.62],[1.16,1.74],[1.16,2.16]] },
  cubo:    { t: .13, borde: 2.02, p: [[.78,.08],[1.1,2.26]] },
  plato:   { t: .16, borde: .55, p: [[.98,.1],[1.3,.34],[1.42,.86]] },
  tubo:    { t: .15, borde: 2.75, p: [[.74,.1],[.78,1.6],[.82,3.1]] },
  jarron:  { t: .16, borde: 1.95, p: [[.72,.1],[1.1,.62],[1.12,1.16],[.84,1.86],[1.0,2.36]] },
};
