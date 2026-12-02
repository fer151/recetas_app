import { useEffect, useState } from "react";

// true cuando la pantalla es de teléfono (mismo punto de corte que movil.css)
const CONSULTA = "(max-width: 800px)";

export function useEsMovil() {
  const [esMovil, setEsMovil] = useState(() => window.matchMedia(CONSULTA).matches);

  useEffect(() => {
    const media = window.matchMedia(CONSULTA);
    const alCambiar = (e) => setEsMovil(e.matches);
    media.addEventListener("change", alCambiar);
    return () => media.removeEventListener("change", alCambiar);
  }, []);

  return esMovil;
}