// Lógica pura de la tanda: solo cálculos. No toca la pantalla ni la base de datos.

export const FRECUENCIAS = {
  semanal: { nombre: "Semanal", unidad: "Semana", por: "por semana", cada: "cada semana", nota: "Una ronda cada 7 días." },
  quincenal: { nombre: "Quincenal", unidad: "Quincena", por: "por quincena", cada: "cada 15 y fin de mes", nota: "Las rondas siguen las quincenas del 15 y del último día del mes." },
  mensual: { nombre: "Mensual", unidad: "Mes", por: "por mes", cada: "cada mes", nota: "Una ronda cada mes, el mismo día de la fecha de inicio (o el último día si el mes es más corto)." },
};
export const etiquetaFrecuencia = (f) => FRECUENCIAS[f] ?? FRECUENCIAS.quincenal;
export const etiquetaPeriodo = (f, numero) => `${etiquetaFrecuencia(f).unidad} ${numero}`;

export const aFecha = (texto) => {            // "2026-12-15" -> Date
  const [a, m, d] = texto.split("-").map(Number);
  return new Date(a, m - 1, d);
};
export const sumarDias = (f, n) => new Date(f.getFullYear(), f.getMonth(), f.getDate() + n);
export const formatear = (f) =>
  f.toLocaleDateString("es-MX", { weekday: "short", day: "numeric", month: "short" });

// Las quincenas son el día 15 y el último día de cada mes.
export function siguienteQuincena(f) {
  const ultimo = new Date(f.getFullYear(), f.getMonth() + 1, 0).getDate();
  if (f.getDate() === 15) return new Date(f.getFullYear(), f.getMonth(), ultimo);
  if (f.getDate() === ultimo) return new Date(f.getFullYear(), f.getMonth() + 1, 15);
  return sumarDias(f, 15);
}

// Mismo día del mes siguiente; si ese mes es más corto, su último día.
function siguienteMes(f, dia) {
  const y = f.getFullYear();
  const m = f.getMonth() + 1;
  const ultimo = new Date(y, m + 1, 0).getDate();
  return new Date(y, m, Math.min(dia, ultimo));
}

export function siguienteFecha(f, frecuencia, diaInicial) {
  if (frecuencia === "semanal") return sumarDias(f, 7);
  if (frecuencia === "mensual") return siguienteMes(f, diaInicial);
  return siguienteQuincena(f);
}

// Una ronda por persona: la persona número 1 recibe en la ronda 1, y así.
export function calcularRondas(tanda, personas) {
  const inicio = aFecha(tanda.inicio);
  const frecuencia = tanda.frecuencia ?? "quincenal";
  let fecha = inicio;
  return personas.map((persona, i) => {
    const ronda = { numero: i + 1, persona, pago: fecha, llegada: sumarDias(fecha, tanda.dias_envio ?? 0) };
    fecha = siguienteFecha(fecha, frecuencia, inicio.getDate());
    return ronda;
  });
}

// Fechas para N rondas cuando solo conocemos el total de participantes (vista Participo).
export function calcularFechasRondas(tanda, totalRondas) {
  const inicio = aFecha(tanda.inicio);
  const frecuencia = tanda.frecuencia ?? "quincenal";
  let fecha = inicio;
  const lista = [];
  for (let i = 1; i <= totalRondas; i++) {
    lista.push({ numero: i, pago: fecha, llegada: sumarDias(fecha, tanda.dias_envio ?? 0) });
    fecha = siguienteFecha(fecha, frecuencia, inicio.getDate());
  }
  return lista;
}

export const pozo = (tanda, cuantasPersonas) => tanda.cuota * cuantasPersonas;
export const dinero = (n) => "$" + Number(n).toLocaleString("es-MX");

// Fecha de la próxima quincena (15 o último día del mes), lista para guardar como "AAAA-MM-DD".
export function proximaQuincena(desde = new Date()) {
  const ultimo = new Date(desde.getFullYear(), desde.getMonth() + 1, 0).getDate();
  const dia = desde.getDate() <= 15 ? 15 : ultimo;
  const dos = (n) => String(n).padStart(2, "0");
  return `${desde.getFullYear()}-${dos(desde.getMonth() + 1)}-${dos(dia)}`;
}