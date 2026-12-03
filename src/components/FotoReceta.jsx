import { useState } from "react";

export default function FotoReceta({ receta, clase = "" }) {
  const [imagenFallida, setImagenFallida] = useState(null);
  const falla = Boolean(receta.imagen) && imagenFallida === receta.imagen;

  return (
    <div className={clase}>
      {!falla && receta.imagen ? (
        <img
          src={receta.imagen}
          alt={receta.nombre}
          onError={() => setImagenFallida(receta.imagen)}
        />
      ) : (
        <span className="foto-emoji">{receta.emoji || "🍽️"}</span>
      )}
    </div>
  );
}
