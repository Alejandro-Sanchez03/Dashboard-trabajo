const TRAZOS: Record<string, string> = {
  trabajo: '<path d="M2.5 18a9.5 9.5 0 0 1 19 0"/><path d="M2.5 18h19v2.5h-19z"/><path d="M12 8.5v3"/>',
  libre: '<path d="M3 11l9-7 9 7"/><path d="M5.5 9.8V20h13V9.8"/><path d="M10 20v-5h4v5"/>',
  ap: '<rect x="3" y="4.5" width="18" height="17" rx="3"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/><path d="M9 15.2l2.1 2.1 3.9-4"/>',
  vac: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/>',
  vacio: '<circle cx="12" cy="12" r="8.5" stroke-dasharray="2.5 3"/>',
  inicio: '<path d="M3 11l9-7 9 7"/><path d="M5.5 9.8V20h13V9.8"/><path d="M10 20v-5h4v5"/>',
  cuadrante: '<rect x="3" y="4.5" width="18" height="17" rx="3"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/>',
  festivos: '<path d="M12 3.2l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.6l-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z"/>',
  permisos: '<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8.5 12.2l2.5 2.5 4.6-5"/>',
  mas: '<circle cx="5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="19" cy="12" r="1.7"/>',
  pin: '<path d="M12 21s-6.5-5.6-6.5-10.5a6.5 6.5 0 0 1 13 0C18.5 15.4 12 21 12 21z"/><circle cx="12" cy="10.5" r="2.3"/>',
  mas2: '<path d="M12 5v14M5 12h14"/>',
  izq: '<path d="M15 5.5L8.5 12l6.5 6.5"/>',
  der: '<path d="M9 5.5l6.5 6.5L9 18.5"/>',
  deshacer: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
  copiar: '<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V5.5A2.5 2.5 0 0 0 13.5 3h-8A2.5 2.5 0 0 0 3 5.5v8A2.5 2.5 0 0 0 5.5 16H8"/>',
  salir: '<path d="M15 4h3.5A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5H15"/><path d="M10 17l-5-5 5-5M5 12h11"/>',
  borrar: '<path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/>',
  cerrar: '<path d="M6 6l12 12M18 6L6 18"/>',
  check: '<path d="M5 12.5l4.2 4.2L19 7"/>',
  subir: '<path d="M12 16V4M7 9l5-5 5 5M4.5 15.5v3.5h15v-3.5"/>',
  sync: '<path d="M20 11.5A8 8 0 0 0 6.2 7.2M4 12.5a8 8 0 0 0 13.8 4.3"/><path d="M6.2 3.2v4h4M17.8 20.8v-4h-4"/>',
  estrella: '<path d="M12 3.2l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.6l-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z"/>',
  sin: '<circle cx="12" cy="12" r="8.5" stroke-dasharray="2.5 3"/>',
  pino: '<path d="M12 2.5l5 7h-2.8l3.8 5.3H6.9L10.7 9.5H8z"/><path d="M11 14.8h2v6.7h-2z"/>',
};

export function icono(nombre: string, tam = 22): string {
  return `<svg class="ico" width="${tam}" height="${tam}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TRAZOS[nombre] ?? ''}</svg>`;
}

/** Icono por código de día: 0 sin marcar, 1 trabajo, 2 libre, 3 AP, 4 vacaciones. */
export const iconoCodigo = (c: number, tam = 22): string =>
  icono(['sin', 'trabajo', 'libre', 'ap', 'vac', 'libre'][c] ?? 'sin', tam);
