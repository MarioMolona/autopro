import { validateFile } from './fileRules';

/** Valida y sube archivos. Devuelve { uploaded: [{id,name,type,size,url}], rejected: [motivos] }. */
export async function uploadFiles(files, uploadFile) {
  const uploaded = [];
  const rejected = [];
  for (const f of Array.from(files || [])) {
    const reason = validateFile(f);
    if (reason) { rejected.push(reason); continue; }
    const url = await uploadFile(f);
    if (url) uploaded.push({ id: crypto.randomUUID(), name: f.name, type: f.type, size: f.size, url });
    else rejected.push(`"${f.name}": no se pudo subir`);
  }
  return { uploaded, rejected };
}

/** ¿El arrastre trae archivos? (para no confundirlo con arrastrar texto) */
export const hasFiles = (e) => Array.from(e.dataTransfer?.types || []).includes('Files');
