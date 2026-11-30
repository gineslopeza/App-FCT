import { abrirLibro, aplicarCambios, type Libro } from './xlsx';
import { aCambios, leerDatos, type Datos, type Operacion } from './modelo';
import { abrirSqlite, aplicarSqlite, esSqlite, iniciarSqlite, leerSqlite } from './sqlite';

/**
 * Un documento abierto: el Excel compartido o una base de datos SQLite. El resto de la app no sabe cuál es:
 * lee `datos` y guarda con `aplicar`, que traduce las operaciones al formato del fichero.
 */
export interface Documento {
  formato: 'excel' | 'sqlite';
  datos: Datos;
  /** Aplica las operaciones sobre ESTE documento (recién leído) y devuelve el fichero nuevo. No modifica este. */
  aplicar(ops: Operacion[]): { bytes: Uint8Array | null; documento: Documento; conflictos: string[] };
}

function docExcel(libro: Libro): Documento {
  const datos = leerDatos(libro);
  return {
    formato: 'excel', datos,
    aplicar(ops) {
      const { cambios, conflictos } = aCambios(datos, libro, ops);
      if (!cambios.length) return { bytes: null, documento: this, conflictos };
      const bytes = aplicarCambios(libro, cambios);
      return { bytes, documento: docExcel(abrirLibro(bytes)), conflictos };
    },
  };
}

function docSqlite(bytes: Uint8Array): Documento {
  const db = abrirSqlite(bytes);
  const datos = leerSqlite(db);
  db.close();
  return {
    formato: 'sqlite', datos,
    aplicar(ops) {
      const copia = abrirSqlite(bytes);
      try {
        const { conflictos, cambios } = aplicarSqlite(copia, ops);
        if (!cambios) return { bytes: null, documento: this, conflictos };
        const nuevos = copia.export();
        return { bytes: nuevos, documento: docSqlite(nuevos), conflictos };
      } finally { copia.close(); }
    },
  };
}

/** Abre un fichero según su contenido (no por la extensión). La primera vez carga el motor de SQLite si hace falta. */
export async function abrirDocumento(bytes: Uint8Array): Promise<Documento> {
  if (esSqlite(bytes)) { await iniciarSqlite(); return docSqlite(bytes); }
  return docExcel(abrirLibro(bytes));
}
/** Versión síncrona para volver a leer un fichero ya abierto (el motor ya está cargado). */
export function abrirDocumentoYa(bytes: Uint8Array): Documento {
  return esSqlite(bytes) ? docSqlite(bytes) : docExcel(abrirLibro(bytes));
}
