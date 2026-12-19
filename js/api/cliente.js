// Capa de acceso a Supabase: sesión + una función api() para todas las llamadas.
import { SUPABASE_URL, CLAVE_PUBLICA } from "../config.js";

const LLAVE = "tanda.sesion";
let sesion = null; // { access_token, refresh_token }

function guardar(datos) {
  sesion = datos ? { access_token: datos.access_token, refresh_token: datos.refresh_token } : null;
  if (sesion) localStorage.setItem(LLAVE, JSON.stringify(sesion));
  else localStorage.removeItem(LLAVE);
}

async function peticion(ruta, { token, ...opciones } = {}) {
  const res = await fetch(SUPABASE_URL + ruta, {
    ...opciones,
    headers: {
      apikey: CLAVE_PUBLICA,
      Authorization: "Bearer " + (token || CLAVE_PUBLICA),
      "Content-Type": "application/json",
      ...opciones.headers,
    },
  });
  const texto = await res.text();
  let datos = null;
  try { datos = texto ? JSON.parse(texto) : null; } catch { datos = { message: texto }; }
  return { res, datos };
}

export async function iniciarSesion(email, password) {
  let respuesta;
  try {
    respuesta = await peticion("/auth/v1/token?grant_type=password", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
  } catch {
    throw new Error("No hay conexión con el servidor.");
  }
  const { res, datos } = respuesta;
  if (res.status === 429) throw new Error("Demasiados intentos. Espera unos minutos.");
  if (res.status >= 500) throw new Error("El servidor no respondió bien. Intenta de nuevo.");
  if (!res.ok) {
    const error = new Error("Correo o contraseña incorrectos.");
    error.tipo = "credenciales";
    throw error;
  }
  guardar(datos);
}

// Usa el refresh_token para obtener una sesión nueva sin pedir la contraseña.
async function renovar() {
  if (!sesion) return false;
  const { res, datos } = await peticion("/auth/v1/token?grant_type=refresh_token", {
    method: "POST",
    body: JSON.stringify({ refresh_token: sesion.refresh_token }),
  });
  if (!res.ok) { guardar(null); return false; }
  guardar(datos);
  return true;
}

// Al abrir la app: si quedó una sesión guardada, la renueva y entra directo.
export async function restaurarSesion() {
  sesion = JSON.parse(localStorage.getItem(LLAVE) || "null");
  return renovar();
}

// Cierra la sesión aquí y también en Supabase (se invalida el token).
export async function cerrarSesion() {
  const token = sesion?.access_token;
  guardar(null);
  if (!token) return;
  try {
    await peticion("/auth/v1/logout?scope=local", { method: "POST", token });
  } catch {
    // Sin conexión: la sesión local ya se borró.
  }
}

// Todas las llamadas a las tablas pasan por aquí.
export async function api(ruta, opciones = {}) {
  let { res, datos } = await peticion(ruta, { ...opciones, token: sesion?.access_token });
  if (res.status === 401 && (await renovar())) {
    ({ res, datos } = await peticion(ruta, { ...opciones, token: sesion.access_token }));
  }
  if (!res.ok) throw new Error(datos?.message || datos?.msg || "Error " + res.status);
  return datos;
}


// ---- Cuentas: registro, código del correo, recuperar contraseña, borrar cuenta ----

function errorDe(res, porDefecto) {
  if (res.status === 429) return new Error("Demasiados intentos. Espera unos minutos.");
  if (res.status >= 500) return new Error("El servidor no respondió bien. Intenta de nuevo.");
  return new Error(porDefecto);
}

async function enviarAuth(ruta, metodo, cuerpo, token) {
  try {
    return await peticion(ruta, { method: metodo, body: JSON.stringify(cuerpo), token });
  } catch {
    throw new Error("No hay conexión con el servidor.");
  }
}

// Crea la cuenta. Con confirmación por correo activada, todavía no hay sesión: falta el código.
export async function registrar(email, password) {
  const { res, datos } = await enviarAuth("/auth/v1/signup", "POST", { email, password });
  if (!res.ok) throw errorDe(res, "No se pudo crear la cuenta. Revisa los datos.");
  if (datos?.access_token) {
    guardar(datos);
    return { sesion: true };
  }
  return { sesion: false };
}

// Confirma un código de 6 dígitos del correo. tipo: "signup" o "recovery".
export async function verificarCodigo(email, token, tipo) {
  const { res, datos } = await enviarAuth("/auth/v1/verify", "POST", { type: tipo, email, token });
  if (!res.ok) throw errorDe(res, "El código no es válido o ya venció.");
  guardar(datos);
}

export async function reenviarCodigo(email) {
  const { res } = await enviarAuth("/auth/v1/resend", "POST", { type: "signup", email });
  if (!res.ok) throw errorDe(res, "No se pudo reenviar el código.");
}

// Responde igual exista o no el correo, para no revelar quién tiene cuenta.
export async function pedirRecuperacion(email) {
  const { res } = await enviarAuth("/auth/v1/recover", "POST", { email });
  if (res.status === 429 || res.status >= 500) throw errorDe(res, "");
}

export async function cambiarPassword(nueva) {
  let { res } = await enviarAuth("/auth/v1/user", "PUT", { password: nueva }, sesion?.access_token);
  if (res.status === 401 && (await renovar())) {
    ({ res } = await enviarAuth("/auth/v1/user", "PUT", { password: nueva }, sesion.access_token));
  }
  if (!res.ok) throw errorDe(res, "No se pudo cambiar la contraseña. Puede ser igual a la anterior o no cumplir los requisitos.");
}

export const obtenerUsuario = () => api("/auth/v1/user");

// Borra la cuenta y todos sus datos (la función de la base de datos hace el trabajo).
export async function eliminarCuenta() {
  await api("/rest/v1/rpc/eliminar_mi_cuenta", { method: "POST", body: "{}" });
  guardar(null);
}