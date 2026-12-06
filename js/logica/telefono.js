// Teléfonos de México: se guardan como 10 dígitos y se les antepone 52 para WhatsApp.

// Acepta "81 1234 5678", "+52 81 1234 5678", "52811234 5678", etc. Devuelve 10 dígitos o null.
export function normalizarTelefono(texto) {
  let d = String(texto ?? "").replace(/\D/g, "");
  if (d.startsWith("52") && d.length > 10) d = d.slice(2);
  if (d.length === 11 && d.startsWith("1")) d = d.slice(1);
  return d.length === 10 ? d : null;
}

export const formatoTelefono = (t) => (t ? `${t.slice(0, 2)} ${t.slice(2, 6)} ${t.slice(6)}` : "");

// Enlace que abre el chat de esa persona con el mensaje ya escrito.
export const enlaceWhatsApp = (telefono, texto) =>
  `https://wa.me/52${telefono}?text=${encodeURIComponent(texto)}`;