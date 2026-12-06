// Validaciones de la app. La base de datos repite estas reglas (CHECK) como segunda barrera.

export const LIMITES = { maxPersonas: 30, maxNombre: 60, maxCuota: 3000, maxEnvio: 60 };

// Limpia espacios y revisa largo, caracteres permitidos y que no esté repetido.
export function validarNombre(texto, existentes = []) {
  const nombre = String(texto ?? "").replace(/\s+/g, " ").trim();
  if (!nombre) return { ok: false, mensaje: "Escribe un nombre." };
  if (nombre.length > LIMITES.maxNombre) {
    return { ok: false, mensaje: `El nombre no puede pasar de ${LIMITES.maxNombre} caracteres.` };
  }
  if (!/^[\p{L}\p{M}][\p{L}\p{M}\p{N} .'’-]*$/u.test(nombre)) {
    return { ok: false, mensaje: "Usa solo letras, números, espacios, punto, apóstrofo o guion." };
  }
  const igual = (a, b) => a.toLocaleLowerCase("es-MX") === b.toLocaleLowerCase("es-MX");
  if (existentes.some((n) => igual(n, nombre))) {
    return { ok: false, mensaje: "Ya hay alguien con ese nombre. Agrega un apellido o una inicial." };
  }
  return { ok: true, valor: nombre };
}

export function validarCuota(valor) {
  const n = Number(valor);
  if (!Number.isInteger(n) || n < 1 || n > LIMITES.maxCuota) {
    return { ok: false, mensaje: `La cuota debe ser un número entero entre 1 y ${LIMITES.maxCuota}.` };
  }
  return { ok: true, valor: n };
}

export function validarEnvio(valor) {
  const n = Number(valor);
  if (!Number.isInteger(n) || n < 0 || n > LIMITES.maxEnvio) {
    return { ok: false, mensaje: `Los días de envío deben ser un entero entre 0 y ${LIMITES.maxEnvio}.` };
  }
  return { ok: true, valor: n };
}

// Acepta "AAAA-MM-DD", que exista en el calendario y que no sea absurda.
export function validarFecha(texto) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto ?? "")) return { ok: false, mensaje: "Elige una fecha válida." };
  const [a, m, d] = texto.split("-").map(Number);
  const f = new Date(a, m - 1, d);
  if (f.getFullYear() !== a || f.getMonth() !== m - 1 || f.getDate() !== d) {
    return { ok: false, mensaje: "Esa fecha no existe." };
  }
  const hoy = new Date();
  const minima = new Date(hoy.getFullYear() - 1, hoy.getMonth(), hoy.getDate());
  const maxima = new Date(hoy.getFullYear() + 2, hoy.getMonth(), hoy.getDate());
  if (f < minima || f > maxima) {
    return { ok: false, mensaje: "La fecha debe estar entre hace un año y dentro de dos años." };
  }
  return { ok: true, valor: texto };
}