// Lógica pura de la tanda: solo cálculos. No toca la pantalla ni la base de datos.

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

// Una ronda por persona: la persona número 1 recibe en la ronda 1, y así.
export function calcularRondas(tanda, personas) {
  let fecha = aFecha(tanda.inicio);
  return personas.map((persona, i) => {
    const ronda = { numero: i + 1, persona, pago: fecha, llegada: sumarDias(fecha, tanda.dias_envio) };
    fecha = siguienteQuincena(fecha);
    return ronda;
  });
}

export const pozo = (tanda, cuantasPersonas) => tanda.cuota * cuantasPersonas;
export const dinero = (n) => "$" + Number(n).toLocaleString("es-MX");