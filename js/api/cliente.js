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