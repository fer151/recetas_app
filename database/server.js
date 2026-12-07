import "dotenv/config";
import { app, asegurarEsquema } from "../lib/app.js";

const puerto = Number(process.env.PORT) || 3000;

asegurarEsquema()
  .then(() => {
    app.listen(puerto, () => {
      console.log(`API conectada a Turso en la nube y disponible en http://localhost:${puerto}`);
    });
  })
  .catch((error) => {
    console.error("No se pudo iniciar la API con Turso en la nube:", error);
    process.exitCode = 1;
  });
