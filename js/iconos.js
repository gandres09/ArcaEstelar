'use strict';
// =====================================================================
//  Íconos propios. En los textos del juego se siguen escribiendo los
//  símbolos de siempre (🔬, 🚀…) y acá se cambian por estos dibujos,
//  tanto en las ventanas como en lo que se pinta en el mapa.
// =====================================================================

// Cada dibujo ocupa 24 × 24. f: relleno, a: relleno con el color de acento, s: línea
const ICONS = {
  manzana: 'f:M12 6.500C9.500 4.500 3.500 5 3.500 12c0 5 3.500 10.500 6.500 10.500 1 0 1.300-.5 2-.5s1 .5 2 .5c3 0 6.500-5.500 6.500-10.500 0-7-6-7.500-8.500-5.500z|s:M12 6.500C12 4 13 2 15 1.500',
  casa: 'f:M12 2L1.500 11.500h3V22h15V11.500h3zM10 22v-7h4v7z',
  nave: 'a:M7 14l-4 5 5-1zM17 14l4 5-5-1z|f:M12 1c4 3 6 7 6 11l-2 6H8l-2-6c0-4 2-8 6-11zm0 6.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z|a:M9.5 19h5L12 23.5z',
  mundo: 's:M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c-5 5-5 13 0 18M12 3c5 5 5 13 0 18',
  espadas: 'f:M2 2h4l11 11-2.5 2.5L3.5 6zM22 2h-4l-4.5 4.5 2.5 2.5L22 5zM10.5 11.5L7 15l2.5 2.5 3.5-3.5z|a:M4 15l5 5-2 2-1.5-1.5L3 23l-2-2 2.500-2.500L2 17zM20 15l-5 5 2 2 1.500-1.500L21 23l2-2-2.500-2.500L22 17z',
  candado: 's:M7.500 11V7.500a4.500 4.500 0 0 1 9 0V11|f:M4 10.500h16V22H4zm8 3a1.800 1.800 0 0 0-1 3.300V19h2v-2.200a1.800 1.800 0 0 0-1-3.300z',
  nube: 'f:M7 19a5 5 0 0 1-.6-10 6 6 0 0 1 11.500 1.200A4.500 4.500 0 0 1 18 19z',
  lluvia: 'f:M7 14a4.500 4.500 0 0 1-.4-9 6 6 0 0 1 11.300 1A4 4 0 0 1 18 14z|a:M7 16h2.400l-1.600 5H5.400zM12 16h2.400l-1.600 5h-2.400zM17 16h2.400l-1.600 5h-2.400z',
  tormenta: 'f:M7 13a4.500 4.500 0 0 1-.4-9 6 6 0 0 1 11.300 1A4 4 0 0 1 18 13z|a:M12.500 12h4l-2.500 4h3.500L10 23.500l1.800-5H8.500z',
  niebla: 's:M3 7h13M6 12h15M3 17h12M18 17h3M19 7h2',
  sol: 'a:M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z|f:M11 1h2v4h-2zM11 19h2v4h-2zM1 11h4v2H1zM19 11h4v2h-4zM4 5.400L5.400 4l2.800 2.800-1.400 1.400zM15.800 17.200l1.400-1.400L20 18.600 18.600 20zM4 18.600l2.800-2.800 1.400 1.400L5.400 20zM15.800 6.800L18.600 4 20 5.400l-2.800 2.800z',
  solbajo: 'a:M6 16a6 6 0 0 1 12 0z|f:M1 17.500h22v2.500H1zM11 3h2v5h-2zM3.200 8.200l1.500-1.400 3 3-1.500 1.400zM20.800 8.200l-1.500-1.400-3 3 1.500 1.400z',
  luna: 'f:M15 2a10 10 0 1 0 7 15.500A9 9 0 0 1 15 2z|a:M19 4l1 2.500 2.500 1-2.500 1-1 2.500-1-2.500-2.500-1 2.500-1z',
  huella: 'f:M12 11c3.500 0 7 4 7 7.200 0 2-1.500 2.800-3 2.800s-2.500-1-4-1-2.500 1-4 1-3-.8-3-2.800C5 15 8.500 11 12 11z|a:M8.500 2.500a2.300 3.200 0 1 0 .01 0zM15.500 2.500a2.300 3.200 0 1 0 .01 0zM3.700 8a2 2.700 0 1 0 .01 0zM20.300 8a2 2.700 0 1 0 .01 0z',
  hueso: 'f:M5 3a3 3 0 0 1 3.500 4.300l8.200 8.200A3 3 0 1 1 18 20.500a3 3 0 1 1-3.700-3.700L6.500 9A3 3 0 1 1 3.500 5.500 3 3 0 0 1 5 3z',
  micro: 'f:M9 2l5-1 2 9-5 1zM4 20h16v2.500H4z|s:M15 6.500a7 7 0 0 1 0 13M7 15.500h7|a:M9.500 11.500l4.500-1 .5 2.500-4.500 1z',
  caja: 'a:M2 7l4-4h12l4 4z|f:M2 8.500h20V21H2zm7 2.500v2.500h6V11z',
  megafono: 'f:M3 9h5l10-6v18L8 15H3zM6 16h4l1.500 6h-4z|a:M19.500 8.500a4 4 0 0 1 0 7z',
  brote: 'f:M11 12h2v11h-2z|f:M12 14C12 8 8 5.500 2 6c0 5.500 4 8 10 8z|a:M12 11c0-5 3.500-8 10-8 0 5.500-4 8-10 8z',
  calavera: 'f:M12 1.500c-6 0-9.500 4-9.500 9 0 3 1.500 5 3.500 6.200V22h12v-5.300c2-1.200 3.500-3.200 3.500-6.200 0-5-3.500-9-9.500-9zM8 9a2.500 2.500 0 1 0 .01 5A2.500 2.500 0 0 0 8 9zm8 0a2.500 2.500 0 1 0 .01 5A2.500 2.500 0 0 0 16 9zm-4 5l-1.500 3h3zM9 19v3h1.500v-3zm4.500 0v3H15v-3z',
  ok: 's3:M4 12.500l5.500 5.500L20 6',
  x: 's3:M5 5l14 14M19 5L5 19',
  disco: 'f:M2 2h16l4 4v16H2zm4 2v6h10V4zm0 10v8h12v-8z|a:M12.500 5h2.500v4h-2.500zM8 16h8v1.600H8zM8 19h8v1.600H8z',
  menu: 'f:M3 4.500h18V8H3zM3 10.300h18v3.500H3zM3 16h18v3.500H3z',
  estrellas: 'f:M9 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z|a:M18.500 1.500l1.200 3.300L23 6l-3.300 1.200-1.200 3.300-1.200-3.300L14 6l3.300-1.200zM18.500 14l1 3 3 1-3 1-1 3-1-3-3-1 3-1z',
  copa: 'f:M6 2h12v8a6 6 0 0 1-4.500 5.800V19H17v3H7v-3h3.500v-3.200A6 6 0 0 1 6 10z|s:M6 4.500H2.500C2.500 9 4 11 6.500 11M18 4.500h3.500c0 4.500-1.500 6.500-4 6.500',
  subir: 'f:M12 2l9 10h-5.500v10h-7V12H3z',
  bajar: 'a:M12 17l-7-8h4V2h6v7h4z|f:M2 15h3.500v4h13v-4H22v7.500H2z',
  sacar: 'a:M12 1l7 8h-4v7H9V9H5z|f:M2 15h3.500v4h13v-4H22v7.500H2z',
  lista: 'f:M4 3h16v20H4zm4 6v1.800h8V9zm0 4v1.800h8V13zm0 4v1.800h5V17z|a:M8 1h8v5H8z',
  brujula: 's:M12 2.500a9.500 9.500 0 1 0 0 19 9.500 9.500 0 0 0 0-19z|a:M17 7l-3 7-4-4z|f:M7 17l3-7 4 4z',
  punto: 'a:M12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12z',
  pin: 'f:M12 1a8 8 0 0 0-8 8c0 5.500 8 14 8 14s8-8.500 8-14a8 8 0 0 0-8-8zm0 5a3 3 0 1 1 0 6 3 3 0 0 1 0-6z',
  alerta: 'f:M12 1.500L23.500 22H.5zM10.700 9v6.500h2.600V9zm0 8.300v2.500h2.600v-2.500z',
  regalo: 'f:M2 7h8.700v5H2zM13.300 7H22v5h-8.700zM3.500 13.500h7.200V22H3.500zM13.300 13.500h7.200V22h-7.200z|a:M12 6.500C9 6.500 6 5.500 6 3.500S10 .5 12 5c2-4.500 6-3.500 6-1.500s-3 3-6 3z',
  estrella: 'f:M12 1.500l3.200 7 7.500.8-5.600 5.100 1.600 7.600L12 18.200 5.300 22l1.600-7.600-5.600-5.100 7.500-.8z',
  escudo: 'f:M12 1.500l9 3V12c0 5-4 8.500-9 10.500C7 20.500 3 17 3 12V4.500z|a:M12 5l5.500 1.800V12c0 3-2.200 5.300-5.500 7z',
  rayo: 'f:M14 1L4 14h6.500L9 23l11-13.500h-7z',
  bandera: 'f:M4 1.500h2.500V23H4z|a:M6.500 3H21l-3.500 4.500L21 12H6.500z',
  volcan: 'f:M8.500 9h7L23 22.500H1z|a:M9 9h6l1 4-2 1-1 3-2-3-3 .5zM11 1h2v5h-2zM6.500 3l1.700-1 2 4-1.700 1zM17.500 3l-1.700-1-2 4 1.700 1z',
  mas: 'f:M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7z', menos: 'f:M3 10h18v4H3z',
  compu: 'f:M2 3h20v14H2zm2.500 2.500v9h15v-9zM7 19.500h10V22H7z|a:M6 7h6v1.800H6zM6 10.500h9v1.800H6z',
  fabrica: 'f:M2 22V11l6 3.500V11l6 3.500V3h6l2 19zm3-5v2.500h3V17zm5 0v2.500h3V17zm5 0v2.500h3V17z',
  robot: 's:M12 2v4|a:M12 .8a1.700 1.700 0 1 0 .01 0z|f:M4 6h16v14H4zm3.500 4v3.500H11V10zm5.500 0v3.500h3.500V10zm-5 6v1.700h8V16zM1.500 10H3v6H1.500zM21 10h1.500v6H21z',
  mira: 's:M12 4.500a7.500 7.500 0 1 0 0 15 7.500 7.500 0 0 0 0-15zM12 1v6M12 17v6M1 12h6M17 12h6|a:M12 10a2 2 0 1 0 .01 0z',
  corazon: 'f:M12 21.500C5 16.500 1.500 12.500 1.500 8a5.500 5.500 0 0 1 10.500-2.500A5.500 5.500 0 0 1 22.500 8c0 4.500-3.500 8.500-10.500 13.500z',
  roto: 'f:M10.500 20.500C4.500 16 1.500 12.500 1.500 8A5.500 5.500 0 0 1 10 3.700L8 9l4 2.500zM13 21c6.500-5 9.500-8.500 9.500-13A5.500 5.500 0 0 0 13 4l-2 4.500 4 2.500z',
  explosion: 'f:M12 1l2.500 6L20 3.500 18 9.500l5.500 2L18 14.500l2.500 6-6-2.500L12 23l-2.500-5-6 2.500 2.500-6L.5 11.500 6 9.500 4 3.500 9.500 7z|a:M12 8.500l1.200 2.300 2.300 1.200-2.300 1.200L12 15.500l-1.200-2.300L8.500 12l2.300-1.200z',
  linterna: 'f:M1.500 9H12v6H1.500zM13 7l3-2v14l-3-2z|a:M18 6.500l4.500-3v3zM18 11h5v2h-5zM18 17.500l4.500 3v-3z',
  plano: 'f:M2 2l20 20H2zm5 12v3.500h3.500zM4 9h2.500v1.500H4zM4 12.500h2v1.500H4z|a:M12 2h10v10h-2.500V4.500H12z',
  pico: 'f:M2.500 9C7 1.500 17 1.500 21.500 9 17 5.500 14 5.500 12.800 5.500L13.500 8h-3l.7-2.500C10 5.500 7 5.500 2.500 9z|a:M10.500 9h3v14h-3z',
  petroleo: 'f:M4 2h16v3h-1v4.500h1v3h-1V19h1v3H4v-3h1v-6.500H4v-3h1V5H4z|a:M12 8c2 2.500 3 4 3 5.500a3 3 0 0 1-6 0C9 12 10 10.500 12 8z',
  mochila: 's:M8.500 5.500V4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v1.500|f:M5 9a5 5 0 0 1 5-4h4a5 5 0 0 1 5 4v13H5zM2 12h2v8H2zM20 12h2v8h-2z|a:M8 13.500h8v5H8z',
  auto: 'f:M5.500 5h13l2.500 6 1.500 1.500V19h-3v2h-3v-2h-9v2h-3v-2h-3v-6.500L3 11zm2 2.500L6 11h12l-1.500-3.500z|a:M4 13.500h4V16H4zM16 13.500h4V16h-4z',
  tren: 'f:M2 11h9V4h11v13H2zm12-4.500V11h5V6.500zM4 5h3v5H4z|a:M5.500 16a3 3 0 1 0 .01 0zM12 16a3 3 0 1 0 .01 0zM18.500 16a3 3 0 1 0 .01 0z',
  mano: 'f:M9 3.500a1.500 1.500 0 0 1 3 0V11h.7V2.500a1.500 1.500 0 0 1 3 0V11h.7V4.500a1.500 1.500 0 0 1 3 0V15c0 5-3 8-7 8-3.500 0-5.500-2-7-5L3 13.500c-.8-1.700 1.500-3 2.700-1.500L8 15V5a.5.5 0 0 1 1-1.500z',
  perillas: 'M3 6h9m6 0h3M3 12h3m6 0h9M3 18h10m6 0h2M15 3v6M9 9v6M16 15v6',
  tacho: 'f:M9 1.500h6V4h6v3H3V4h6zM4.500 8.500h15L18 23H6zm4 3l.5 8h1.700l-.4-8zm5.200 0l-.4 8H15l.5-8z',
  girar: 's:M19.500 9A8.500 8.500 0 1 0 20.500 13|f:M22.500 2v9h-9z',
  deshacer: 's:M5 9h9a6 6 0 0 1 0 12H8|f:M9.500 2.500v13L1.500 9z',
  mover: 'f:M12 .5L16 5h-2.700v5.700H19V8l4.500 4-4.500 4v-2.700h-5.700V19H16l-4 4.500L8 19h2.700v-5.700H5V16L.5 12 5 8v2.700h5.700V5H8z',
  copiar: 'a:M7 1.500h15V17h-4V5.500H7z|f:M2 7h14.500v15.500H2zm3.500 4v1.800H13V11zm0 4v1.800H13V15z',
  pegar: 'f:M3 3h18v20H3zm3 4v13h12V7z|a:M8 1h8v5H8zM8.500 10h7v7h-7z',
  enchufe: 'f:M7 1.500h2.500V7H7zM14.500 1.500H17V7h-2.500zM4 8h16v3a8 8 0 0 1-6.500 7.800V23h-3v-4.200A8 8 0 0 1 4 11z',
  triste: 's:M12 2.500a9.500 9.500 0 1 0 0 19 9.500 9.500 0 0 0 0-19zM7.500 17.500c2-3.500 7-3.500 9 0|f:M7 8h3v3.500H7zM14 8h3v3.500h-3z',
  rapido: 'f:M2 4l10 8-10 8zM12.500 4l10 8-10 8z',
  globo: 'f:M2 3h20v14H12l-6 5.500V17H2z|a:M6 7h12v1.800H6zM6 11h8v1.800H6z',
  atomo: 's:M12 8c6 0 10 1.700 10 4s-4 4-10 4S2 14.300 2 12s4-4 10-4zM15.500 10c3 5.200 3.500 9.500 1.500 10.700-2 1.100-5.500-1.500-8.500-6.700S5 4.500 7 3.300c2-1.100 5.500 1.500 8.500 6.700z|a:M12 9.800a2.200 2.200 0 1 0 .01 0z',
  casco: 'f:M12 1.500a9 9 0 0 0-9 9c0 3 1.300 5.300 3 7V22h12v-4.500c1.700-1.700 3-4 3-7a9 9 0 0 0-9-9zM7 8h10v6H7z|a:M8.500 9.500h4L10 12.500H8.500z',
  corona: 'f:M1.500 6l5.500 4.500L12 3l5 7.500L22.500 6 20 17H4z|a:M4 18.500h16V22H4z',
  anillo: 's:M12 9a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13z|a:M8 1.500h8l2 3-6 5.500-6-5.500z',
  llave: 'f:M21.500 5.500l-4 4-3-3 4-4a6.500 6.500 0 0 0-8.300 8.300L1.500 19.500l3 3 8.700-8.700a6.500 6.500 0 0 0 8.300-8.300z',
  reciclar: 's:M5 14l-2 3.500 1.500 3H11M14 20.500h5l2-3.500-2.500-4M9 7.500L12 3l3.500.5 2 4|f:M10.500 17v7l4-3.500zM15 14l6-2.500.5 5zM5 7l5-1.500L11 11z',
  gente: 'f:M8 3a4 4 0 1 0 .01 0zM1 21v-5a5 5 0 0 1 5-4.500h4A5 5 0 0 1 15 16v5z|a:M17 5a3.200 3.200 0 1 0 .01 0zM16 12.500h2a5 5 0 0 1 5 4.500v4h-6v-5a6 6 0 0 0-1-3.500z',
  construir: 'f:M3 22V2h3.500v3H22v3.500h-3.500V12h-2V8.500h-10V22zM1 20.500h8V23H1z|a:M13 13h9v9h-9z',
  antena: 'f:M3 4.500C2 13 9 21 18.500 20zM10 20.500l1.500-4 4.500 6.500H7z|s:M10.500 13l6-6M14 2.500a7.500 7.500 0 0 1 7.500 7.500|a:M17 4.500a2.200 2.200 0 1 0 .01 0z',
  bicho: 'f:M12 7c4 0 6 3 6 7.500S15.500 22.500 12 22.500 6 19 6 14.500 8 7 12 7zM8.500 5.500a3.500 3.500 0 0 1 7 0z|s:M6.500 11L2 8M17.500 11L22 8M6 15H1.500M18 15h4.500M7 19l-4 3M17 19l4 3M9 3L7 1M15 3l2-2',
  bota: 'f:M6 1.500h8.500V11c1.500 3 7 2.500 7 7v1H6z|a:M6 20.500h15.500V23H6z',
  reloj: 's:M12 3.500a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v6l4 2.500|f:M9 .5h6v2H9z',
  gema: 'f:M6 3h12l5 6-11 13L1 9zm-.5 7L10 15.500 8 10zm5 0L12 16l1.500-6zM16 10l-2 5.500 4.500-5.500z',
  casa: 'f:M12 1.500L23.500 12H20v10.500h-6V15h-4v7.500H4V12H.5z',
  escoba: 'a:M19.500 1l2.500 2.500-9 9-2.500-2.500z|f:M9.500 11l4 4c0 4-3 7.500-7.500 8L1.500 18.500c3.500-1 5-3.500 8-7.500z',
  carpeta: 'f:M2 3.500h8l2.500 3H22v3H6L3.500 18H2z|a:M7 11h17l-3.500 10H3.500z',
  bidon: 'f:M4 6.500L8 2h12v20.500H4zM10 4.500V7h7V4.500zM8 11l3 4-3 4h2.500l1.800-2.400L14 19h2.500l-3-4 3-4H14l-1.700 2.400L10.500 11z',
  remera: 'f:M8 2l4 3 4-3 7 4.500-3 6-2.500-1.500V22h-11V11L4 12.500 1 6.500z',
  barras: 'f:M2 13h5v9H2zM9.500 7h5v15h-5z|a:M17 2h5v20h-5z',
  foco: 'f:M12 1a7.500 7.500 0 0 0-4 13.800V17h8v-2.200A7.500 7.500 0 0 0 12 1z|a:M8 18.500h8V20H8zM9.500 21h5v2h-5z',
  vapor: 's:M6 3c-3 4 3 5 0 10M12 3c-3 4 3 5 0 10M18 3c-3 4 3 5 0 10|f:M3 16h18l-2 6H5z',
  chip: 'f:M5 5h14v14H5zm4 4v6h6V9z|f:M7.500 1.500h2V4h-2zM14.500 1.500h2V4h-2zM7.500 20h2v2.500h-2zM14.500 20h2v2.500h-2zM1.500 7.500H4v2H1.500zM1.500 14.500H4v2H1.500zM20 7.500h2.500v2H20zM20 14.500h2.500v2H20z|a:M10.500 10.500h3v3h-3z',
  espada: 'f:M22.500 1.500L21 8.500 11 18.500 5.500 13 15.500 3z|a:M4.500 12l7.500 7.500-2 2-2.500-2.500L4 22.500 1.500 20 5 16.500 2.500 14z',
  gota: 'f:M12 1.500c5 6 7.500 9.500 7.500 13.500a7.500 7.500 0 0 1-15 0c0-4 2.500-7.500 7.500-13.500z',
  cometa: 'f:M16 10a6 6 0 1 0 .01 0z|a:M1 1l10 6-3 3zM9 1l7 6h-3zM1 9l6 7v-3z',
  pala: 'f:M4 13l7 7-1.500 1.500C7 24 0 24 0 24s0-7 2.500-9.500z|a:M16.500 5l2.500 2.500L10 16.500 7.500 14zM15 2.500L18 0l6 6-2.500 3z',
  play: 'f:M5 2.500L21 12 5 21.500z', pausa: 'f:M4 3h5.500v18H4zM14.500 3H20v18h-5.500z',
  ojo: 'f:M12 4.500C6 4.500 2 9 .5 12 2 15 6 19.500 12 19.500S22 15 23.500 12C22 9 18 4.500 12 4.500zm0 3a4.500 4.500 0 1 1 0 9 4.500 4.500 0 0 1 0-9z|a:M12 10a2 2 0 1 0 .01 0z',
  tapado: 's:M1.500 9c5 7.500 16 7.500 21 0M4.500 12.500L2 16M9 14.500L8 19M15 14.500l1 4.500M19.500 12.500L22 16',
  infinito: 's:M12 12c-2.500-3.500-4-5-6-5a5 5 0 0 0 0 10c2 0 3.500-1.500 6-5s4-5 6-5a5 5 0 0 1 0 10c-2 0-3.500-1.500-6-5z',
  sobre: 'f:M1.500 4h21L12 12.500zM1.500 7L12 15.500 22.500 7v13h-21z',
  llavecita: 'f:M7 6a6 6 0 1 0 5.600 8H15v3h3.500v-3H20v4h3.500v-8H12.600A6 6 0 0 0 7 6zm0 4a2 2 0 1 1 0 4 2 2 0 0 1 0-4z',
  pino: 'f:M12 .5l6 7.500h-2.500l4.500 6h-3l4.500 5.500h-19L7 14H4l4.500-6H6z|a:M10.500 20.500h3v3h-3z',
  espiral: 's:M12 12c0-2 3-2 3 .5S12 16.500 9.500 15 6.500 9 10 7s9 1 9 5.500S15 21.500 10 21 2 16 3 10',
  platillo: 'a:M7 9a5 6 0 0 1 10 0z|f:M12 9.500c7 0 11 2 11 4.500s-4 4.500-11 4.500S1 16.500 1 14s4-4.500 11-4.500zM6 19l-2 4h2.500l1.700-3.500zM18 19l2 4h-2.500l-1.700-3.500z',
  sonido: 'f:M2 8h5l6-5.500v19L7 16H2z|s:M16 8.500a5 5 0 0 1 0 7M18.500 5a9.500 9.500 0 0 1 0 14',
  nota: 'f:M8 3l13-2v16h-2.500V6.500L10.500 8v11H8z|a:M6.500 16a3.500 3 0 1 0 .01 0zM17 14a3.500 3 0 1 0 .01 0z',
  pregunta: 's3:M7 8.500a5 5 0 1 1 7.500 4.300c-1.800 1-2.500 1.700-2.500 3.700|f:M10.200 19h3.600v3.500h-3.600z',
  dedo: 'f:M8 2.500a2 2 0 0 1 4 0V10l7 1.500a2.500 2.500 0 0 1 2 2.500v3c0 4-2.500 6-6 6h-2c-2.500 0-4-1.500-5.500-4L3 13.500c-.8-1.700 1.500-3 2.800-1.500L8 14.500z',
  esquina: 's3:M5 3v14h13|f:M15 11.500L22.500 17 15 22.500z',
};
const EMOJI = {
  '🍎': 'manzana', '🏠': 'casa', '💧': 'gota',
  '🚀': 'nave', '⚙️': 'perillas', '🌐': 'mundo', '🌍': 'mundo', '⚔️': 'espadas', '🔒': 'candado', '☁️': 'nube', '🌧️': 'lluvia', '⛈️': 'tormenta', '🌫️': 'niebla', '☀️': 'sol', '🌅': 'solbajo', '🌇': 'solbajo', '🌙': 'luna', '🌕': 'luna',
  '🐕': 'huella', '🐾': 'huella', '🐈': 'huella', '🐇': 'huella', '🦊': 'huella', '🐉': 'huella', '🐧': 'huella', '🪑': 'huella', '🐌': 'bicho', '🐛': 'bicho', '🦴': 'hueso', '🔬': 'micro', '📦': 'caja', '📣': 'megafono', '🌱': 'brote',
  '💀': 'calavera', '☠️': 'calavera', '✔': 'ok', '✔️': 'ok', '✅': 'ok', '✓': 'ok', '✕': 'x', '❌': 'x', '💾': 'disco', '☰': 'menu', '🌌': 'estrellas', '✨': 'estrellas', '🎆': 'estrellas', '🏆': 'copa', '⬆️': 'subir', '📋': 'lista', '🧭': 'brujula',
  '🟢': 'punto', '●': 'punto', '📍': 'pin', '📌': 'pegar', '⚠️': 'alerta', '🎁': 'regalo', '⭐': 'estrella', '★': 'estrella', '💛': 'corazon', '🛡️': 'escudo', '🦾': 'escudo', '🦺': 'escudo', '⚡': 'rayo', '🏳️': 'bandera', '🏴‍☠️': 'calavera', '🌋': 'volcan',
  '➕': 'mas', '➖': 'menos', '🖥️': 'compu', '🏭': 'fabrica', '🤖': 'robot', '🎯': 'mira', '❤️': 'corazon', '💔': 'roto', '💥': 'explosion', '💣': 'explosion', '🔦': 'linterna', '📐': 'plano', '👻': 'plano', '⛏️': 'pico', '🛢️': 'petroleo', '🎒': 'mochila',
  '🚗': 'auto', '🚂': 'tren', '✋': 'mano', '👋': 'mano', '🧤': 'mano', '🗑️': 'tacho', '🔄': 'girar', '↶': 'deshacer', '🚚': 'mover', '🔌': 'enchufe', '😢': 'triste', '🥺': 'triste', '⏩': 'rapido', '💬': 'globo', '📥': 'bajar', '⬇️': 'bajar', '📤': 'sacar',
  '☢️': 'atomo', '⚛️': 'atomo', '🧑‍🚀': 'casco', '👤': 'casco', '🧍': 'casco', '⛑️': 'casco', '🥷': 'casco', '👑': 'corona', '💍': 'anillo', '📿': 'gema', '💎': 'gema', '🛠️': 'llave', '🧰': 'llave', '♻️': 'reciclar', '🤝': 'gente', '👥': 'gente',
  '🏗️': 'construir', '📡': 'antena', '🛰️': 'antena', '🚶': 'bota', '👟': 'bota', '🥾': 'bota', '⏱️': 'reloj', '🏠': 'casa', '🧹': 'escoba', '📂': 'carpeta', '⛽': 'bidon', '👕': 'remera', '📊': 'barras', '💡': 'foco', '♨️': 'vapor', '🧠': 'chip',
  '🗡️': 'espada', '🩸': 'gota', '☄️': 'cometa', '🏝️': 'pala', '▶️': 'play', '⏸️': 'pausa', '👁️': 'ojo', '🙈': 'tapado', '♾️': 'infinito', '📨': 'sobre', '🔑': 'llavecita', '🌲': 'pino', '🌀': 'espiral', '🛸': 'platillo', '🔊': 'sonido', '🎵': 'nota',
  '❔': 'pregunta', '👆': 'dedo', '↺': 'esquina',
};
const EMOJI_RE = new RegExp(Object.keys(EMOJI).sort((a, b) => b.length - a.length).map((e) => e.replace('\uFE0F', '\uFE0F?')).join('|'), 'gu');
const iconNameOf = (e) => EMOJI[e] || EMOJI[e + '\uFE0F'] || EMOJI[e.replace('\uFE0F', '')];
const ICON_PARTS = Object.fromEntries(Object.entries(ICONS).map(([k, v]) => [k, v.split('|').map((p) => { const i = p.indexOf(':'); return [p.slice(0, i), p.slice(i + 1)]; })]));

const SVG_NS = 'http://www.w3.org/2000/svg';
const iconProto = {};
function iconEl(name) {
  if (!iconProto[name]) {
    const s = document.createElementNS(SVG_NS, 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'ic'); s.setAttribute('aria-hidden', 'true');
    for (const [k, d] of ICON_PARTS[name]) { const p = document.createElementNS(SVG_NS, 'path'); p.setAttribute('d', d); p.setAttribute('class', 'i' + k); s.appendChild(p); }
    iconProto[name] = s;
  }
  return iconProto[name].cloneNode(true);
}
// Para armar HTML a mano: icon('nave')
const icon = (name) => iconEl(name).outerHTML;
const noEmoji = (s) => String(s).replace(EMOJI_RE, '').replace(/ {2,}/g, ' ').trim();

// Cambia los símbolos de un texto por los dibujos
function iconifyText(n) {
  const s = n.nodeValue, par = n.parentNode;
  if (!par || !s) return;
  EMOJI_RE.lastIndex = 0;
  if (!EMOJI_RE.test(s)) return;
  const tag = par.nodeName;
  if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'TEXTAREA' || tag === 'INPUT' || par.isContentEditable) return;
  if (tag === 'OPTION' || tag === 'TITLE') { const t = noEmoji(s); if (t !== s) n.nodeValue = t; return; }
  const f = document.createDocumentFragment();
  let i = 0;
  s.replace(EMOJI_RE, (m, at) => { if (at > i) f.appendChild(document.createTextNode(s.slice(i, at))); f.appendChild(iconEl(iconNameOf(m))); i = at + m.length; return m; });
  if (i < s.length) f.appendChild(document.createTextNode(s.slice(i)));
  par.replaceChild(f, n);
}
function iconify(root) {
  if (root.nodeType === 3) { iconifyText(root); return; }
  if (root.nodeType !== 1 || root.namespaceURI === SVG_NS) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), list = [];
  while (w.nextNode()) list.push(w.currentNode);
  list.forEach(iconifyText);
}
iconify(document.body);
new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.isConnected) iconify(n); }).observe(document.body, { childList: true, subtree: true });

// Escribe un texto solo si cambió (así no se rehacen los dibujos a cada rato)
function setText(el, s) { if (el._txt !== s) { el._txt = s; el.textContent = s; } }

// El mismo dibujo, pero en el mapa
const iconPaths = {};
function drawIcon(g, name, x, y, size, color = '#efeee6', accent = '#ff7a4d', edge = INK) {
  name = ICON_PARTS[name] ? name : iconNameOf(name);
  if (!name) return;
  const ps = iconPaths[name] || (iconPaths[name] = ICON_PARTS[name].map(([k, d]) => [k, new Path2D(d)]));
  g.save(); g.translate(x - size / 2, y - size / 2); g.scale(size / 24, size / 24); g.lineJoin = 'round';
  if (edge) { g.strokeStyle = edge; for (const [k, p] of ps) { g.lineWidth = k[0] === 's' ? (k === 's3' ? 8 : 7) : 4; g.stroke(p); } }
  for (const [k, p] of ps) if (k[0] === 's') { g.strokeStyle = color; g.lineWidth = k === 's3' ? 3.6 : 2.4; g.stroke(p); } else { g.fillStyle = k === 'a' ? accent : color; g.fill(p, 'evenodd'); }
  g.restore();
}
