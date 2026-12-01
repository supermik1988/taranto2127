/** Ciò che dipende dal dispositivo: file scaricati e schermo intero. */

/** Fa scaricare un testo come file. Non esce niente dal dispositivo. */
export function downloadText(name: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  // Subito sarebbe troppo presto: alcuni browser leggono il file dopo il clic.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Entra o esce dallo schermo intero; null dove il browser non lo permette. */
export function fullscreenAction(): (() => void) | null {
  if (document.fullscreenEnabled !== true) return null;
  return () => {
    const change = document.fullscreenElement === null ? document.documentElement.requestFullscreen() : document.exitFullscreen();
    change.catch(() => undefined); // il browser può rifiutare: si gioca lo stesso
  };
}
