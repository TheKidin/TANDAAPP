// Validaciones de la app. La base de datos repite estas reglas (CHECK) como segunda barrera.

export const LIMITES = { maxPersonas: 30, maxNombre: 60, maxCuota: 1000000, maxTope: 100000000, maxEnvio: 60, maxTandas: 20, maxNombreTanda: 80 };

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

// Nombre de una tanda: parecido al de una persona, pero más largo y con algunos símbolos más.
export function validarNombreTanda(texto, existentes = []) {
  const nombre = String(texto ?? "").replace(/\s+/g, " ").trim();
  if (!nombre) return { ok: false, mensaje: "Escribe un nombre para la tanda." };
  if (nombre.length > LIMITES.maxNombreTanda) {
    return { ok: false, mensaje: `El nombre no puede pasar de ${LIMITES.maxNombreTanda} caracteres.` };
  }
  if (!/^[\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N} .,'’&()#/-]*$/u.test(nombre)) {
    return { ok: false, mensaje: "Usa solo letras, números, espacios y signos comunes (. , - & ( ) #)." };
  }
  const igual = (a, b) => a.toLocaleLowerCase("es-MX") === b.toLocaleLowerCase("es-MX");
  if (existentes.some((n) => igual(n, nombre))) {
    return { ok: false, mensaje: "Ya tienes una tanda con ese nombre." };
  }
  return { ok: true, valor: nombre };
}


export function validarFrecuencia(valor) {
  return ["semanal", "quincenal", "mensual"].includes(valor)
    ? { ok: true, valor }
    : { ok: false, mensaje: "Elige una frecuencia válida." };
}

// Tope del pozo por ronda: opcional. Vacío significa "sin tope".
export function validarTope(valor) {
  const texto = String(valor ?? "").trim();
  if (!texto) return { ok: true, valor: null };
  const n = Number(texto);
  if (!Number.isInteger(n) || n < 1 || n > LIMITES.maxTope) {
    return { ok: false, mensaje: `El tope debe ser un número entero entre 1 y ${LIMITES.maxTope}.` };
  }
  return { ok: true, valor: n };
}

export function validarCorreo(texto) {
  const correo = String(texto ?? "").trim().toLowerCase();
  if (correo.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo)) {
    return { ok: false, mensaje: "Escribe un correo válido." };
  }
  return { ok: true, valor: correo };
}

// 10 a 72 caracteres (72 bytes es el límite del cifrado de contraseñas), con letras y números.
export function validarPassword(texto) {
  const p = String(texto ?? "");
  if (p.length < 10) return { ok: false, mensaje: "La contraseña debe tener al menos 10 caracteres." };
  if (new TextEncoder().encode(p).length > 72) {
    return { ok: false, mensaje: "La contraseña es demasiado larga (máximo 72 caracteres)." };
  }
  if (!/[A-Za-z]/.test(p) || !/\d/.test(p)) return { ok: false, mensaje: "Usa al menos una letra y un número." };
  return { ok: true, valor: p };
}

// CLABE interbancaria en México: opcional; si se captura debe tener 18 dígitos.
export function validarClabe(texto) {
  const limpia = String(texto ?? "").replace(/\s+/g, "");
  if (!limpia) return { ok: true, valor: null };
  if (!/^\d{18}$/.test(limpia)) {
    return { ok: false, mensaje: "La CLABE debe tener exactamente 18 dígitos." };
  }
  return { ok: true, valor: limpia };
}

export function validarTextoOpcional(texto, max = 60, etiqueta = "El campo") {
  const limpio = String(texto ?? "").replace(/\s+/g, " ").trim();
  if (!limpio) return { ok: true, valor: null };
  if (limpio.length > max) {
    return { ok: false, mensaje: `${etiqueta} no puede pasar de ${max} caracteres.` };
  }
  return { ok: true, valor: limpio };
}

export function validarCodigoTanda(texto) {
  const codigo = String(texto ?? "").trim().toUpperCase();
  if (!/^[A-Z0-9]{4,12}$/.test(codigo)) {
    return { ok: false, mensaje: "Escribe el código de invitación de la tanda." };
  }
  return { ok: true, valor: codigo };
}