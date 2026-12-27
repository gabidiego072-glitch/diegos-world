// Aspecto de los 20 mundos (4 por bioma) y bolas de la tienda.
// col: [bloque, principal, secundario] · cuerpo/borde: colores del recipiente
const M = (nombre, bio, hora, esp, col, cuerpo, borde, pista) => ({ nombre, bio, hora, esp, col, cuerpo, borde, pista });
export const MUNDOS = [
  M('Setas saltarinas', 'selva', 'dia', 0, ['#ffffff', '#ff4b3e', '#ffc93c'], '#ff8a1f', '#fff1c9', 'Las setas te lanzan hacia arriba'),
  M('Las ruinas', 'selva', 'noche', 0, ['#cfe0ff', '#ff7a3c', '#e8b06a'], '#2fb8a8', '#ffe08a', 'Con fuerza, las vasijas se rompen'),
  M('Corrientes', 'selva', 'dia', 1, ['#fff0d0', '#1fb6d9', '#ffd23c'], '#7c4be0', '#ffd23c', 'El aire empuja la bola: aprovéchalo'),
  M('El templo', 'selva', 'noche', 1, ['#d8e8d0', '#ff4b5e', '#ffc93c'], '#ffb31f', '#c2402c', 'Dale al botón rojo para abrir la puerta'),
  M('Gominolas', 'dulces', 'dia', 0, ['#ffffff', '#ff3d86', '#28c3ea'], '#6a4be8', '#ffe27a', 'Las gominolas te escupen con fuerza'),
  M('Gelatina', 'dulces', 'noche', 0, ['#ffe4f4', '#ff5aa8', '#7be04a'], '#ff8a1f', '#fff3dc', 'En la gelatina te pegas y vuelves a tirar gratis'),
  M('Regaliz', 'dulces', 'dia', 1, ['#ffeedd', '#e8304a', '#8a4be0'], '#22b573', '#fff3dc', 'Las cintas arrastran la bola'),
  M('Cañones de caramelo', 'dulces', 'noche', 1, ['#fbe2ff', '#ff4f6a', '#ffcf3c'], '#28b8e0', '#ffd23c', 'Cae dentro del cañón y saldrás disparado'),
  M('Hielo quebradizo', 'hielo', 'dia', 0, ['#ffffff', '#ff5a4a', '#ffc23c'], '#ff6a3c', '#fff6e6', 'El hielo cuarteado se rompe si le das fuerte'),
  M('El lago', 'hielo', 'noche', 0, ['#d8e6ff', '#ff6f91', '#ffd23c'], '#ffb31f', '#e8f4ff', 'En el agua la bola flota'),
  M('Portales', 'hielo', 'dia', 1, ['#f0f8ff', '#ff7a1f', '#2f8bff'], '#e0407a', '#fff0d8', 'Entra por un portal y sal por el otro'),
  M('Ventisca', 'hielo', 'noche', 1, ['#c8dcff', '#36d0c0', '#ffcf3c'], '#ff7a3c', '#e8f4ff', 'El viento va por rachas: espera tu momento'),
  M('Planetas', 'espacio', 'dia', 0, ['#ffffff', '#ff9a3c', '#48d8ff'], '#ff4f8a', '#ffe08a', 'Los planetas atraen la bola'),
  M('Láseres', 'espacio', 'noche', 0, ['#ffe0ea', '#48e0ff', '#ffd23c'], '#36c98a', '#fff0d8', 'No toques un láser encendido'),
  M('Órbitas', 'espacio', 'dia', 1, ['#dfe6ff', '#a86bff', '#48ffc8'], '#ffb31f', '#7048e0', 'Curva el tiro con la gravedad'),
  M('La estación', 'espacio', 'noche', 1, ['#ffd8d0', '#ffcf3c', '#48d8ff'], '#28a8f0', '#ffe9c0', 'Cintas, cañones y gravedad juntos'),
  M('Suelo de lava', 'volcan', 'dia', 0, ['#ffffff', '#ffb01f', '#36c8d8'], '#28b8c8', '#ffe9c0', '¡El suelo quema! No lo toques'),
  M('Géiseres', 'volcan', 'noche', 0, ['#e8dcff', '#ffcf3c', '#48d0ff'], '#7be04a', '#fff0d8', 'Súbete al chorro cuando salte'),
  M('La fragua', 'volcan', 'dia', 1, ['#ffe6da', '#c8d0e0', '#ffb01f'], '#ffcf3c', '#c2402c', 'Pasa entre los martillos'),
  M('Corazón del volcán', 'volcan', 'noche', 1, ['#ffd8e8', '#ff5a7a', '#48e0ff'], '#ff9a1f', '#fff0d8', 'Todo junto. Suerte'),
];
// e: rebote · g: peso · mu: agarre (efecto) · r: radio
export const BOLAS = [
  { id: 'tigre', nombre: 'Tigre', precio: 0, e: .78, g: 1, mu: .3, r: .46, rug: .22, nota: 'La de siempre' },
  { id: 'playa', nombre: 'Playa', precio: 150, e: .78, g: .8, mu: .25, r: .49, rug: .35, nota: 'Flota más' },
  { id: 'basket', nombre: 'Básquet', precio: 250, n: 1, e: .73, g: 1, mu: .5, r: .47, rug: .7, nota: 'Mucho agarre' },
  { id: 'golf', nombre: 'Golf', precio: 350, n: 1, e: .82, g: 1.05, mu: .2, r: .38, rug: .25, nota: 'Pequeña y viva' },
  { id: 'sandia', nombre: 'Sandía', precio: 450, e: .66, g: 1.05, mu: .35, r: .47, rug: .3, nota: 'Bota poco' },
  { id: 'ojo', nombre: 'Ojo', precio: 600, e: .76, g: .92, mu: .3, r: .45, rug: .08, nota: 'Te vigila' },
  { id: 'marmol', nombre: 'Mármol', precio: 800, e: .60, g: 1.12, mu: .25, r: .44, rug: .1, nota: 'Pesada y precisa' },
  { id: 'planeta', nombre: 'Planeta', precio: 1000, e: .78, g: .72, mu: .3, r: .47, rug: .45, nota: 'Baja gravedad' },
  { id: 'acero', nombre: 'Acero', precio: 1400, e: .48, g: 1.2, mu: .2, r: .42, rug: .16, metal: 1, nota: 'Casi no rebota' },
  { id: 'lava', nombre: 'Lava', precio: 2000, n: 1, e: .85, g: 1, mu: .3, r: .46, rug: .75, brillo: 1, nota: 'Rebote salvaje' },
];
