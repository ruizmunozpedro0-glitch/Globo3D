
/* Función: Cargar los archivos JSON utilizados por la aplicación
y dar formato a los valores estadísticos.

Los datos provienen de la Actividad 1.*/

/*Esta función permite cargar archivos JSON mediante
fetch(), 
 Utilizamos async y await porque la lectura del archivos una operación asíncrona.*/

export async function cargarJSON(ruta) {

    // Solicitamos el archivo utilizando su ruta.
    const respuesta = await fetch(ruta);

    // Comprobamos si el archivo se cargó correctamente.
    if (!respuesta.ok) {

        // Si ocurre un error HTTP, mostramos su código.
        throw Error(`${ruta}: HTTP ${respuesta.status}`);
    }

    // Convertimos la respuesta a un objeto JavaScript.
    return respuesta.json();
}



   export const formato = (numero) => {

    // Verificamos si el valor está ausente.
    if (numero === null || numero === undefined) {
        return 'Dato no disponible';
    }

    // Aplicamos el formato numérico de México.
    return new Intl.NumberFormat('es-MX', {
        maximumFractionDigits: 2
    }).format(numero);
};
